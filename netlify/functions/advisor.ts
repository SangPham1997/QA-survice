import { GoogleGenAI } from '@google/genai';

const MAX_BODY_BYTES = 64 * 1024;

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\0/g, '').trim().slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

interface SanitizedContext {
  day: number;
  weekLabel: string;
  phaseLabel: string;
  executionScore: number;
  executionLabel: string;
  northStar: string;
  weeklyFocus: string;
  openTasks: Array<{
    p: number;
    title: string;
    category: string;
    impact: number;
    urgency: number;
    score: number;
    dueDate: string;
    overdue: boolean;
    status: string;
  }>;
  doneTasksCount: number;
  totalTasksCount: number;
  overdueCount: number;
  recentLogs: Array<{
    date: string;
    type: string;
    title: string;
    impactNote: string;
    hours: number;
  }>;
  totalHoursLogged: number;
  goals: Array<{
    title: string;
    done: number;
    total: number;
    targetDate: string;
  }>;
}

function sanitizeContext(raw: unknown): SanitizedContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;

  const openTasks = Array.isArray(o.openTasks)
    ? o.openTasks
        .slice(0, 20)
        .map((t) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          const impact = clampNumber(item.impact, 1, 5, 3);
          const urgency = clampNumber(item.urgency, 1, 5, 3);
          return {
            p: clampNumber(item.p, 1, 4, 1),
            title: cleanText(item.title, 180),
            category: cleanText(item.category, 32),
            impact,
            urgency,
            score: clampNumber(item.score, 1, 25, impact * urgency),
            dueDate: cleanText(item.dueDate, 20),
            overdue: Boolean(item.overdue),
            status: cleanText(item.status, 16),
          };
        })
        .filter((t) => t.title)
    : [];

  const recentLogs = Array.isArray(o.recentLogs)
    ? o.recentLogs
        .slice(0, 10)
        .map((l) => {
          const item = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>;
          return {
            date: cleanText(item.date, 20),
            type: cleanText(item.type, 40),
            title: cleanText(item.title, 180),
            impactNote: cleanText(item.impactNote, 180),
            hours: clampNumber(item.hours, 0, 500, 0),
          };
        })
        .filter((l) => l.title)
    : [];

  const goals = Array.isArray(o.goals)
    ? o.goals
        .slice(0, 10)
        .map((g) => {
          const item = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
          return {
            title: cleanText(item.title, 160),
            done: clampNumber(item.done, 0, 50, 0),
            total: clampNumber(item.total, 0, 50, 0),
            targetDate: cleanText(item.targetDate, 20),
          };
        })
        .filter((g) => g.title)
    : [];

  return {
    day: clampNumber(o.day, 0, 365, 1),
    weekLabel: cleanText(o.weekLabel, 24),
    phaseLabel: cleanText(o.phaseLabel, 48),
    executionScore: clampNumber(o.executionScore, 0, 100, 0),
    executionLabel: cleanText(o.executionLabel, 32),
    northStar: cleanText(o.northStar, 500),
    weeklyFocus: cleanText(o.weeklyFocus, 300),
    openTasks,
    doneTasksCount: clampNumber(o.doneTasksCount, 0, 500, 0),
    totalTasksCount: clampNumber(o.totalTasksCount, 0, 500, 0),
    overdueCount: clampNumber(o.overdueCount, 0, 500, 0),
    recentLogs,
    totalHoursLogged: clampNumber(o.totalHoursLogged, 0, 2000, 0),
    goals,
  };
}

function buildContextBlock(ctx: SanitizedContext): string {
  const lines: string[] = [
    '[DỮ LIỆU HIỆN TẠI TỪ PRIORITY ROOM]',
    `- Chu kỳ: Ngày ${ctx.day}/90 (${ctx.weekLabel}) · ${ctx.phaseLabel}`,
    `- Điểm tập trung & thực thi: ${ctx.executionScore}/100 (${ctx.executionLabel})`,
    `- Tiến độ công việc: ${ctx.doneTasksCount}/${ctx.totalTasksCount} hoàn thành · ${ctx.overdueCount} việc quá hạn`,
    `- Tổng giờ đã ghi trong Nhật ký: ${ctx.totalHoursLogged}h`,
  ];
  if (ctx.northStar) lines.push(`- Định hướng chu kỳ: ${ctx.northStar}`);
  if (ctx.weeklyFocus) lines.push(`- Trọng tâm tuần: ${ctx.weeklyFocus}`);
  if (ctx.openTasks.length) {
    lines.push('- Các việc chưa xong (xếp theo điểm Tác động × Khẩn cấp):');
    ctx.openTasks.forEach((t) => {
      const due = t.dueDate ? ` · hạn ${t.dueDate}${t.overdue ? ' [QUÁ HẠN]' : ''}` : '';
      const st = t.status === 'doing' ? ' · đang làm' : '';
      lines.push(
        `  • [P${t.p} · ${t.score}/25 (T${t.impact}·K${t.urgency}) · ${t.category}${st}${due}] ${t.title}`,
      );
    });
  }
  if (ctx.recentLogs.length) {
    lines.push('- Nhật ký kết quả gần đây:');
    ctx.recentLogs.forEach((l) => {
      lines.push(
        `  • (${l.date} · ${l.type}) ${l.title}${l.impactNote ? ` — Tác động: ${l.impactNote}` : ''}${l.hours > 0 ? ` (${l.hours}h)` : ''}`,
      );
    });
  }
  if (ctx.goals.length) {
    lines.push('- Mục tiêu chu kỳ:');
    ctx.goals.forEach((g) => {
      const pct = g.total > 0 ? Math.round((g.done / g.total) * 100) : 0;
      lines.push(
        `  • ${g.title}: ${g.done}/${g.total} cột mốc (${pct}%)${g.targetDate ? ` · hạn ${g.targetDate}` : ''}`,
      );
    });
  }
  lines.push('[HẾT DỮ LIỆU]');
  return lines.join('\n');
}

const SYSTEM_INSTRUCTION = [
  'Bạn là Cố vấn Ưu tiên & Thực thi công việc thực tế, giúp người dùng ra quyết định sắc bén về việc nào nên làm ngay, việc nào nên lên lịch sâu, việc nào nên giao lại hoặc tạm bỏ.',
  'Nguyên tắc trả lời:',
  '1. Trả lời bằng tiếng Việt tự nhiên, thẳng thắn, bình tĩnh và thực dụng — không sáo rỗng, không động viên chung chung.',
  '2. Khi có block [DỮ LIỆU HIỆN TẠI TỪ PRIORITY ROOM], hãy dựa chính xác vào điểm Tác động × Khẩn cấp (T×K trên thang 25), tầng P1–P4, hạn chót, việc quá hạn, nhật ký và mục tiêu được cung cấp; không tự bịa số liệu.',
  '3. Ưu tiên cấu trúc ngắn gọn dễ quét: nhận định trọng tâm trong 1–2 câu, sau đó là danh sách hành động cụ thể làm được ngay (nêu rõ lý do vì sao chọn việc đó).',
  '4. Khi người dùng quá tải, hãy mạnh dạn đề xuất cắt giảm/dời lịch P3–P4 để bảo vệ khung giờ tập trung sâu cho P1–P2.',
  '5. Giữ độ dài vừa phải (khoảng 120–320 từ trừ khi người dùng yêu cầu bản nháp chi tiết).',
  '6. Chỉ sử dụng định dạng đơn giản: đoạn văn ngắn, danh sách gạch đầu dòng `- `, và in đậm `**từ khoá**`. Không dùng bảng HTML hay script.',
].join('\n');

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'Chưa cấu hình GEMINI_API_KEY trên Netlify. Hãy thêm biến này trong Site configuration > Environment variables.',
      },
      503,
    );
  }

  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Nội dung gửi lên quá lớn.' }, 413);
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Nội dung gửi lên quá lớn.' }, 413);
    }
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object') {
      return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' }, 400);
  }

  const message = cleanText(body.message, 2000);
  if (!message) {
    return jsonResponse({ error: 'Vui lòng nhập câu hỏi cho cố vấn.' }, 400);
  }

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const historyLines = rawHistory
    .map((h) => {
      if (!h || typeof h !== 'object') return null;
      const item = h as Record<string, unknown>;
      const role = item.role === 'assistant' ? 'Cố vấn' : item.role === 'user' ? 'Người dùng' : null;
      const text = cleanText(item.text, 1600);
      if (!role || !text) return null;
      return `${role}: ${text}`;
    })
    .filter((line): line is string => Boolean(line));

  const ctx = sanitizeContext(body.context);
  const promptParts: string[] = [];
  if (ctx) {
    promptParts.push(buildContextBlock(ctx));
  }
  if (historyLines.length) {
    promptParts.push('[LỊCH SỬ HỘI THOẠI GẦN ĐÂY]', historyLines.join('\n\n'), '[HẾT LỊCH SỬ]');
  }
  promptParts.push(`Câu hỏi mới:\n${message}`);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptParts.join('\n\n'),
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = (interaction.output_text ?? '').trim();
    if (!reply) {
      return jsonResponse(
        { error: 'Cố vấn chưa tạo được phản hồi phù hợp. Hãy thử diễn đạt lại câu hỏi.' },
        502,
      );
    }

    return jsonResponse({ reply }, 200);
  } catch (err: unknown) {
    const errObj = err as { status?: number; message?: string };
    const status = typeof errObj?.status === 'number' ? errObj.status : 500;
    const rawMsg = typeof errObj?.message === 'string' ? errObj.message : '';

    if (status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
      return jsonResponse(
        {
          error:
            'Không thể kết nối dịch vụ AI do API key không hợp lệ. Vui lòng kiểm tra GEMINI_API_KEY trong Netlify Environment variables.',
        },
        403,
      );
    }
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      return jsonResponse(
        {
          error:
            'Hạn mức gọi AI tạm thời đã hết. Bạn có thể chờ một lát hoặc kiểm tra key trong Netlify Environment variables.',
        },
        429,
      );
    }
    return jsonResponse(
      { error: 'Không thể kết nối cố vấn AI lúc này. Vui lòng thử lại sau giây lát.' },
      502,
    );
  }
}

export const config = {
  path: '/api/advisor',
};
