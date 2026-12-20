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
  riskScore: number;
  riskLabel: string;
  northStar: string;
  weeklyFocus: string;
  openTasks: Array<{ p: number; week: string; impact: string; title: string }>;
  doneTasksCount: number;
  totalTasksCount: number;
  recentProofs: Array<{ date: string; type: string; title: string; impact: string; hours: number }>;
  totalHoursSaved: number;
  skills: Array<{ name: string; done: number; total: number }>;
  fundMonths: number;
  fundTarget: number;
  weeklyTouches: number;
}

function sanitizeContext(raw: unknown): SanitizedContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;

  const openTasks = Array.isArray(o.openTasks)
    ? o.openTasks
        .slice(0, 20)
        .map((t) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          return {
            p: clampNumber(item.p, 1, 4, 1),
            week: cleanText(item.week, 24),
            impact: cleanText(item.impact, 16),
            title: cleanText(item.title, 180),
          };
        })
        .filter((t) => t.title)
    : [];

  const recentProofs = Array.isArray(o.recentProofs)
    ? o.recentProofs
        .slice(0, 10)
        .map((p) => {
          const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
          return {
            date: cleanText(item.date, 20),
            type: cleanText(item.type, 40),
            title: cleanText(item.title, 180),
            impact: cleanText(item.impact, 180),
            hours: clampNumber(item.hours, 0, 168, 0),
          };
        })
        .filter((p) => p.title)
    : [];

  const skills = Array.isArray(o.skills)
    ? o.skills
        .slice(0, 5)
        .map((s) => {
          const item = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
          return {
            name: cleanText(item.name, 80),
            done: clampNumber(item.done, 0, 10, 0),
            total: clampNumber(item.total, 1, 10, 5),
          };
        })
        .filter((s) => s.name)
    : [];

  return {
    day: clampNumber(o.day, 0, 365, 1),
    weekLabel: cleanText(o.weekLabel, 24),
    phaseLabel: cleanText(o.phaseLabel, 48),
    riskScore: clampNumber(o.riskScore, 0, 100, 78),
    riskLabel: cleanText(o.riskLabel, 24),
    northStar: cleanText(o.northStar, 500),
    weeklyFocus: cleanText(o.weeklyFocus, 300),
    openTasks,
    doneTasksCount: clampNumber(o.doneTasksCount, 0, 500, 0),
    totalTasksCount: clampNumber(o.totalTasksCount, 0, 500, 0),
    recentProofs,
    totalHoursSaved: clampNumber(o.totalHoursSaved, 0, 168, 0),
    skills,
    fundMonths: clampNumber(o.fundMonths, 0, 120, 0),
    fundTarget: clampNumber(o.fundTarget, 1, 24, 6),
    weeklyTouches: clampNumber(o.weeklyTouches, 0, 100, 0),
  };
}

function buildContextBlock(ctx: SanitizedContext): string {
  const lines: string[] = [
    '[DỮ LIỆU HIỆN TẠI TỪ QA WAR ROOM]',
    `- Tiến độ: Ngày ${ctx.day}/90 (${ctx.weekLabel}) · ${ctx.phaseLabel}`,
    `- Chỉ số rủi ro sa thải: ${ctx.riskScore}/100 (${ctx.riskLabel})`,
    `- Công việc: ${ctx.doneTasksCount}/${ctx.totalTasksCount} đã hoàn thành`,
    `- Tổng giờ giải phóng ước tính: ${ctx.totalHoursSaved}h/tuần`,
    `- Quỹ dự phòng: ${ctx.fundMonths.toFixed(1)} tháng (mục tiêu ${ctx.fundTarget} tháng)`,
    `- Tương tác mạng lưới tuần này: ${ctx.weeklyTouches}/2 lần`,
  ];
  if (ctx.northStar) lines.push(`- North Star: ${ctx.northStar}`);
  if (ctx.weeklyFocus) lines.push(`- Trọng tâm tuần: ${ctx.weeklyFocus}`);
  if (ctx.openTasks.length) {
    lines.push('- Các việc chưa xong ưu tiên:');
    ctx.openTasks.forEach((t) => {
      lines.push(`  • [P${t.p} · ${t.week} · tác động ${t.impact}] ${t.title}`);
    });
  }
  if (ctx.recentProofs.length) {
    lines.push('- Bằng chứng giá trị gần đây:');
    ctx.recentProofs.forEach((p) => {
      lines.push(
        `  • (${p.date} · ${p.type}) ${p.title}${p.impact ? ` — Tác động: ${p.impact}` : ''}${p.hours > 0 ? ` (+${p.hours}h/tuần)` : ''}`,
      );
    });
  }
  if (ctx.skills.length) {
    lines.push('- Tiến độ kỹ năng:');
    ctx.skills.forEach((s) => {
      lines.push(`  • ${s.name}: ${s.done}/${s.total}`);
    });
  }
  lines.push('[HẾT DỮ LIỆU]');
  return lines.join('\n');
}

const SYSTEM_INSTRUCTION = [
  'Bạn là Cố vấn Chiến lược QA/QE thực chiến, đồng hành trực tiếp với Sang (Junior QA đang hướng tới Quality Engineer trong 90 ngày, bối cảnh team QA giảm từ 4 xuống 2 và Senior đã nghỉ).',
  'Nguyên tắc trả lời:',
  '1. Trả lời bằng tiếng Việt tự nhiên, thẳng thắn, bình tĩnh và thực dụng — không sáo rỗng, không động viên chung chung.',
  '2. Khi có block [DỮ LIỆU HIỆN TẠI TỪ QA WAR ROOM], hãy dựa chính xác vào con số, việc P1–P4 chưa xong, bằng chứng và quỹ đệm đó để đưa lời khuyên sát thực tế; không tự bịa số liệu mới.',
  '3. Ưu tiên cấu trúc ngắn gọn dễ đọc: tóm tắt nhận định trong 1–2 câu, sau đó là các gạch đầu dòng hành động cụ thể làm được ngay trong tuần.',
  '4. Khi được nhờ soạn kịch bản nói chuyện với lead, CV, hoặc báo cáo release, hãy viết theo ngôn ngữ kinh doanh/rủi ro (thay vì % pass thuần tuý).',
  '5. Giữ độ dài vừa phải (khoảng 120–320 từ trừ khi người dùng yêu cầu bản thảo chi tiết).',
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
      const role = item.role === 'assistant' ? 'Cố vấn' : item.role === 'user' ? 'Sang' : null;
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
  promptParts.push(`Câu hỏi mới từ Sang:\n${message}`);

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
