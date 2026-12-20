import type {
  ImpactKey,
  Priority,
  ProofType,
  RiskBand,
  SkillKey,
  WarRoomState,
} from './types';

export const STORAGE_KEY = 'qa-warroom-v1';

export const PRIORITIES: Record<
  Priority,
  { name: string; time: string; color: string; short: string }
> = {
  1: { name: 'Sống sót quá tải', time: 'Tuần 1–4', color: '#FFB224', short: 'P1' },
  2: { name: 'Bằng chứng giá trị', time: 'Tháng 1–3', color: '#2CE08D', short: 'P2' },
  3: { name: 'Kỹ năng cửa mở', time: 'Tháng 1–6', color: '#38CFFB', short: 'P3' },
  4: { name: 'Đường lui chủ động', time: 'Song song', color: '#B78CFF', short: 'P4' },
};

export const IMPACT_META: Record<ImpactKey, { label: string; weight: number }> = {
  cao: { label: 'Cao', weight: 3 },
  vua: { label: 'Vừa', weight: 2 },
  thap: { label: 'Thấp', weight: 1 },
};

export const PROOF_TYPES: Record<
  ProofType,
  { label: string; color: string }
> = {
  risk: { label: 'Chặn rủi ro sớm', color: '#FFB224' },
  bug: { label: 'Bug đắt giá', color: '#FF5468' },
  process: { label: 'Cải tiến quy trình', color: '#38CFFB' },
  biz: { label: 'Ngôn ngữ business', color: '#B78CFF' },
};

export const SKILLS_META: Record<
  SkillKey,
  { name: string; color: string; stat: string; milestones: string[] }
> = {
  playwright: {
    name: 'Playwright · tầng framework',
    color: '#38CFFB',
    stat: 'Đang bắt kịp Selenium trong tin tuyển dụng',
    milestones: [
      'Cài & chạy test đầu tiên với fixtures',
      'Page Object + data factory tái sử dụng',
      'Parallel + retry + trace khi fail',
      'Suite ổn định 2 tuần không flaky',
      'Review & merge test của người khác',
    ],
  },
  cicd: {
    name: 'CI/CD ownership',
    color: '#2CE08D',
    stat: '47% tin QA yêu cầu · tăng từ 37%',
    milestones: [
      'Vẽ được sơ đồ pipeline hiện tại của team',
      'Job smoke chạy mỗi đêm',
      'Chạy mỗi PR, báo cáo ngay trong PR',
      'Chặn merge khi fail + quy trình unblock',
      'Theo dõi flaky rate & thời gian pipeline hằng tuần',
    ],
  },
  ai: {
    name: 'AI-assisted có kiểm soát',
    color: '#B78CFF',
    stat: '+27% lương cho người adopt AI trong testing',
    milestones: [
      'Prompt chuẩn sinh test case từ ticket',
      'Checklist review test do AI viết',
      'AI sinh dữ liệu biên & tóm tắt ticket',
      'Đo giờ tiết kiệm/tuần có kiểm chứng',
      'Chia sẻ quy trình + tài liệu hoá cho team',
    ],
  },
};

export const SKILL_LEVELS = [
  'Chưa bắt đầu',
  'Khởi động',
  'Đang dựng',
  'Chạy được',
  'Thành hệ thống',
  'Dạy lại được',
];

export const MARKET_METRICS = [
  {
    value: '3–4/10',
    color: '#FF5468',
    text: 'QA sống sót mỗi đợt cắt — manual bị loại đầu tiên, việc đẩy sang dev',
  },
  {
    value: '1/7',
    color: '#38CFFB',
    text: 'tin QA nhắc công cụ AI — 18 tháng trước chỉ là 1/300',
  },
  {
    value: '47%',
    color: '#2CE08D',
    text: 'tin tuyển dụng yêu cầu CI/CD — tăng từ 37% trong hơn một năm',
  },
  {
    value: '+27%',
    color: '#B78CFF',
    text: 'lương được báo cáo cho người adopt AI trong testing',
  },
];

export const RISK_BANDS: RiskBand[] = [
  {
    min: 70,
    label: 'Nguy kịch',
    color: '#FF5468',
    hint: 'Vùng đỏ. Ưu tiên P1 ngay tuần này: đàm phán phạm vi bằng bảng việc × giờ × rủi ro, và AI hoá việc lặp.',
  },
  {
    min: 55,
    label: 'Cao',
    color: '#FF7A45',
    hint: 'Rủi ro cao nhưng chưa phải mục tiêu đầu tiên. Hoàn thành P1 và ghi bằng chứng đầu tiên để hạ nhiệt nhanh nhất.',
  },
  {
    min: 40,
    label: 'Trung bình',
    color: '#FFB224',
    hint: 'Đang hạ nhiệt. Đẩy P3: đưa suite vào CI — hạ tầng chạy mỗi PR là thứ khó thay thế nhất.',
  },
  {
    min: 25,
    label: 'Hạ nhiệt',
    color: '#38CFFB',
    hint: 'Vùng kiểm soát. Duy trì nhật ký giá trị hằng tuần và nuôi mạng lưới đều đặn 30 phút.',
  },
  {
    min: 0,
    label: 'Vững vàng',
    color: '#2CE08D',
    hint: 'Bạn đang là người kiểm soát rủi ro chất lượng, có bằng chứng nhìn thấy được. Giữ nhịp này.',
  },
];

export function bandForScore(score: number): RiskBand {
  return RISK_BANDS.find((b) => score >= b.min) ?? RISK_BANDS[RISK_BANDS.length - 1];
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(s: string): Date {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function formatDateVN(s: string): string {
  const d = parseISODate(s);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function formatVND(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;
}

export function formatOneDecimal(n: number): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n);
}

export function isoWeekKey(d: Date): string {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7));
  const w1 = new Date(t.getFullYear(), 0, 4);
  const weekNum =
    1 +
    Math.round(
      ((t.getTime() - w1.getTime()) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7,
    );
  return `${t.getFullYear()}-W${pad2(weekNum)}`;
}

export function weekSortKey(w: string): number {
  const m = /([WM])(\d+)/.exec(w || '');
  if (!m) return 90;
  return m[1] === 'W' ? Number(m[2]) : 40 + Number(m[2]) * 4;
}

export function seedState(): WarRoomState {
  return {
    v: 1,
    startDate: '2026-12-21',
    northStar:
      'Trong 90 ngày, chuyển từ «junior thủ công được giữ vì rẻ» thành «người kiểm soát rủi ro chất lượng, dùng automation + AI nhân năng suất, có bằng chứng giá trị nhìn thấy được».',
    weeklyFocus:
      'Tuần 1: lập bảng tải việc (việc × giờ × rủi ro) và chốt ưu tiên với lead bằng văn bản.',
    nextReview: '2026-12-27',
    view: { p: 'all', status: 'all', sort: 'manual' },
    tasks: [
      {
        id: uid(),
        p: 1,
        title: 'Lập bảng tải việc: đầu việc × giờ × rủi ro nếu bỏ sót',
        note: 'Thêm cột đề xuất cắt/giảm. Mang theo khi họp lead — đừng nói «em không làm hết được».',
        week: 'W1',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 1,
        title: 'Họp 15′ với lead: chốt ưu tiên & phần cắt giảm',
        note: 'Câu hỏi chốt: «Trong 2 người, buộc phải bỏ một số thứ. Ưu tiên của team là gì?» — ghi lại bằng văn bản.',
        week: 'W1',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 1,
        title: 'Dùng AI sinh test case cho 2 module regression ổn định',
        note: 'Review kỹ assert trước khi dùng. Mục tiêu: giải phóng thời gian, không phải «dùng AI cho oai».',
        week: 'W2',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 1,
        title: 'Script hoá smoke test chạy mỗi sáng',
        note: 'Báo kết quả vào kênh team — để giá trị được nhìn thấy.',
        week: 'W2–3',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 1,
        title: 'Lập risk heatmap tính năng → chọn vùng test sâu',
        note: 'Tính năng × xác suất lỗi × mức ảnh hưởng business. Bạn là người quyết định «test cái gì quan trọng nhất».',
        week: 'W3',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 1,
        title: 'Chốt định nghĩa «đủ chất lượng để ship» với team',
        note: 'Bug mức nào chặn ship, mức nào chấp nhận — thống nhất trước khi kỳ vọng lệch nhau.',
        week: 'W4',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 2,
        title: 'Mở nhật ký giá trị — ghi mục đầu tiên trong tuần',
        note: 'Đã có các mục mẫu bên Nhật ký. Duy trì mỗi tuần, ghi ngay khi xảy ra.',
        week: 'W1',
        impact: 'vua',
        done: true,
      },
      {
        id: uid(),
        p: 2,
        title: 'Mỗi tuần: 1 rủi ro chặn sớm + 1 bug đắt giá + 1 cải tiến',
        note: 'Đây là chất liệu cho 1:1, review và phỏng vấn sau này.',
        week: 'Hằng tuần',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 2,
        title: 'Báo cáo release bằng ngôn ngữ business',
        note: '«Rủi ro chính còn lại là X, ảnh hưởng ~Y%, đề xuất chấp nhận hoặc hoãn Z» — thay vì «pass 95%».',
        week: 'W3',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 2,
        title: 'Đưa 1 con số tiết kiệm giờ vào buổi 1:1 gần nhất',
        note: 'VD: smoke script giải phóng 3h/tuần cho test khám phá.',
        week: 'W4',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 2,
        title: 'Tổng hợp «bằng chứng quý» cho buổi review',
        note: '3 tác động lớn nhất + số liệu + bài học để trình bày rõ ràng trong buổi đánh giá.',
        week: 'M3',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 3,
        title: 'Dựng khung Playwright: fixtures + parallel + retry',
        note: 'Framework, không phải script lẻ — thứ phân biệt «người sống sót» với «người bị thay thế».',
        week: 'M1–2',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 3,
        title: 'Đưa suite vào CI: chạy mỗi PR, chặn merge khi fail',
        note: 'Suite chỉ chạy trên máy cá nhân không được tính là hạ tầng.',
        week: 'M2',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 3,
        title: 'Quy trình review test do AI viết + checklist chất lượng',
        note: 'Assert đúng hành vi? Data đúng? Có flaky không? AI đề xuất — bạn phán đoán.',
        week: 'M2–3',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 3,
        title: 'AI sinh dữ liệu test & tóm tắt ticket có kiểm chứng',
        note: 'Luôn kiểm chứng đầu ra. Đo giờ tiết kiệm được và ghi vào nhật ký.',
        week: 'M1',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 4,
        title: 'Viết lại CV theo kết quả: 3 dòng tác động có số',
        note: '«Thiết kế chiến lược test cho X, giảm 30% thời gian regression, phát hiện sớm rủi ro Y».',
        week: 'M1',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 4,
        title: '30 phút/tuần: 1 bài LinkedIn + nhắn 1–2 người mạng lưới',
        note: 'Nuôi quan hệ trước khi cần. Ghi vào mục Mạng lưới trong Đường lui.',
        week: 'Hằng tuần',
        impact: 'vua',
        done: false,
      },
      {
        id: uid(),
        p: 4,
        title: 'Quỹ dự phòng: đạt mốc 3 tháng chi phí thiết yếu',
        note: 'Tài khoản dễ rút. Đạt 3 trước, hướng tới 6 — điều kiện để bình tĩnh đàm phán.',
        week: 'M2–3',
        impact: 'cao',
        done: false,
      },
      {
        id: uid(),
        p: 4,
        title: 'Theo dõi 3 hiring manager / QA lead công ty mục tiêu',
        note: 'Tương tác nhẹ hằng tuần để khi cần có người để hỏi, thay vì rải CV vào khoảng trống.',
        week: 'M1',
        impact: 'thap',
        done: false,
      },
    ],
    proofs: [
      {
        id: uid(),
        date: '2026-12-18',
        type: 'risk',
        title: 'Chặn race condition luồng áp mã giảm giá trước release 2.41',
        detail:
          'Phát hiện 2 request đồng thời áp 2 mã → tổng tiền âm. Ước tính ảnh hưởng ~3% đơn hàng giờ cao điểm nếu lọt ra.',
        impact: 'Ngăn lỗi tiền trực tiếp trước release',
        hours: 0,
      },
      {
        id: uid(),
        date: '2026-12-16',
        type: 'process',
        title: 'Script smoke test 12 bước: 4 phút thay vì 45 phút thủ công',
        detail:
          'Chạy mỗi sáng trước standup, kết quả đẩy vào kênh team. Thời gian dư chuyển sang test khám phá vùng rủi ro cao.',
        impact: 'Giải phóng ~3h/tuần cho việc chỉ người làm được',
        hours: 3,
      },
      {
        id: uid(),
        date: '2026-12-12',
        type: 'biz',
        title: 'Báo cáo release bằng ngôn ngữ rủi ro thay vì % pass',
        detail:
          'Đề xuất hoãn ship 24h vì rủi ro thanh toán còn mở; lead chấp nhận, tránh được một đợt hotfix cuối tuần.',
        impact: 'Tránh hotfix ~2 ngày công của cả team',
        hours: 0,
      },
      {
        id: uid(),
        date: '2026-12-08',
        type: 'bug',
        title: 'Bắt lỗi tính sai thuế đơn B2B trong UAT',
        detail:
          'Lệch 8% VAT cho đơn >50 triệu. Nếu lọt ra production: hoàn tiền hàng loạt + rủi ro phạt hợp đồng.',
        impact: 'Tránh thiệt hại tài chính trực tiếp',
        hours: 0,
      },
    ],
    skills: {
      playwright: { m: [true, true, false, false, false] },
      cicd: { m: [true, false, false, false, false] },
      ai: { m: [true, true, false, false, false] },
    },
    fund: { saved: 38000000, monthly: 12000000, target: 6 },
    cv: [
      { t: 'CV viết theo kết quả: 3 dòng tác động có số', done: true },
      { t: 'Portfolio: 1 case study «ngăn bug đắt giá»', done: false },
      { t: 'LinkedIn headline: QA → Quality Engineering', done: false },
    ],
    touches: [
      {
        id: uid(),
        date: '2026-12-15',
        note: 'Comment bài của anh T. (QA Lead cũ) về flaky test',
      },
      {
        id: uid(),
        date: '2026-12-09',
        note: 'Nhắn hỏi thăm chị H. đang làm QE ở công ty mục tiêu',
      },
    ],
  };
}

function isPriority(v: unknown): v is Priority {
  return v === 1 || v === 2 || v === 3 || v === 4;
}

function isImpact(v: unknown): v is ImpactKey {
  return v === 'cao' || v === 'vua' || v === 'thap';
}

function isProofType(v: unknown): v is ProofType {
  return v === 'risk' || v === 'bug' || v === 'process' || v === 'biz';
}

export function normalizeState(raw: unknown): WarRoomState {
  const base = seedState();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;

  const tasks = Array.isArray(o.tasks)
    ? o.tasks
        .filter(
          (t): t is Record<string, unknown> =>
            Boolean(t && typeof t === 'object' && 'id' in t && 'title' in t && t.title),
        )
        .map((t) => {
          const pNum = clamp(Number(t.p) || 1, 1, 4);
          return {
            id: String(t.id),
            p: (isPriority(pNum) ? pNum : 1) as Priority,
            title: String(t.title),
            note: typeof t.note === 'string' ? t.note : '',
            week: typeof t.week === 'string' && t.week.trim() ? t.week : 'W1',
            impact: isImpact(t.impact) ? t.impact : 'vua',
            done: Boolean(t.done),
          };
        })
    : base.tasks;

  const proofs = Array.isArray(o.proofs)
    ? o.proofs
        .filter(
          (p): p is Record<string, unknown> =>
            Boolean(p && typeof p === 'object' && 'id' in p && 'title' in p && p.title),
        )
        .map((p) => ({
          id: String(p.id),
          date: typeof p.date === 'string' && p.date ? p.date : todayISO(),
          type: isProofType(p.type) ? p.type : 'risk',
          title: String(p.title),
          detail: typeof p.detail === 'string' ? p.detail : '',
          impact: typeof p.impact === 'string' ? p.impact : '',
          hours: Math.max(0, Number(p.hours) || 0),
        }))
    : base.proofs;

  const rawSkills = (o.skills && typeof o.skills === 'object'
    ? o.skills
    : {}) as Record<string, { m?: unknown }>;
  const skills = { ...base.skills };
  (Object.keys(SKILLS_META) as SkillKey[]).forEach((key) => {
    const arr = Array.isArray(rawSkills[key]?.m)
      ? (rawSkills[key].m as unknown[])
      : base.skills[key].m;
    skills[key] = { m: [0, 1, 2, 3, 4].map((i) => Boolean(arr[i])) };
  });

  const rawFund = (o.fund && typeof o.fund === 'object'
    ? o.fund
    : {}) as Record<string, unknown>;
  const fund = {
    saved: Math.max(0, Number(rawFund.saved ?? base.fund.saved) || 0),
    monthly: Math.max(0, Number(rawFund.monthly ?? base.fund.monthly) || 0),
    target: (Number(rawFund.target) === 3 ? 3 : 6) as 3 | 6,
  };

  const rawView = (o.view && typeof o.view === 'object'
    ? o.view
    : {}) as Record<string, unknown>;
  const viewP = ['all', '1', '2', '3', '4'].includes(String(rawView.p))
    ? (String(rawView.p) as WarRoomState['view']['p'])
    : 'all';
  const viewStatus = ['all', 'open', 'done'].includes(String(rawView.status))
    ? (String(rawView.status) as WarRoomState['view']['status'])
    : 'all';
  const viewSort = ['manual', 'impact', 'week', 'open'].includes(String(rawView.sort))
    ? (String(rawView.sort) as WarRoomState['view']['sort'])
    : 'manual';

  const cv =
    Array.isArray(o.cv) && o.cv.length
      ? o.cv
          .filter(
            (c): c is Record<string, unknown> =>
              Boolean(c && typeof c === 'object' && 't' in c && c.t),
          )
          .map((c) => ({ t: String(c.t), done: Boolean(c.done) }))
      : base.cv;

  const touches = Array.isArray(o.touches)
    ? o.touches
        .filter(
          (t): t is Record<string, unknown> =>
            Boolean(t && typeof t === 'object' && 'id' in t && 'note' in t),
        )
        .map((t) => ({
          id: String(t.id),
          date: typeof t.date === 'string' && t.date ? t.date : todayISO(),
          note: String(t.note),
        }))
    : base.touches;

  return {
    v: 1,
    startDate: typeof o.startDate === 'string' && o.startDate ? o.startDate : base.startDate,
    northStar: typeof o.northStar === 'string' ? o.northStar : base.northStar,
    weeklyFocus: typeof o.weeklyFocus === 'string' ? o.weeklyFocus : base.weeklyFocus,
    nextReview: typeof o.nextReview === 'string' && o.nextReview ? o.nextReview : base.nextReview,
    view: { p: viewP, status: viewStatus, sort: viewSort },
    tasks,
    proofs,
    skills,
    fund,
    cv: cv.length ? cv : base.cv,
    touches,
  };
}
