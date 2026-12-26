import type {
  ExecutionBand,
  LogType,
  Priority,
  PriorityRoomState,
  ScoreLevel,
  TaskCategory,
  TaskItem,
  TaskStatus,
} from './types';

export const STORAGE_KEY = 'priority-room-v1';
export const ADVISOR_STORAGE_KEY = 'priority-room-advisor-v1';

export const PRIORITIES: Record<
  Priority,
  { name: string; subtitle: string; color: string; short: string }
> = {
  1: {
    name: 'Làm ngay',
    subtitle: 'Khẩn cấp & Quan trọng',
    color: '#FF5468',
    short: 'P1',
  },
  2: {
    name: 'Lên lịch chủ động',
    subtitle: 'Tác động cao · Chủ động',
    color: '#2CE08D',
    short: 'P2',
  },
  3: {
    name: 'Xử lý nhanh',
    subtitle: 'Khẩn · Có thể gom / giao',
    color: '#FFB224',
    short: 'P3',
  },
  4: {
    name: 'Backlog',
    subtitle: 'Ưu tiên thấp · Xem lại sau',
    color: '#8FA2C2',
    short: 'P4',
  },
};

export const TASK_CATEGORIES: Record<TaskCategory, { label: string; color: string }> = {
  'chiến lược': { label: 'Chiến lược', color: '#B78CFF' },
  'dự án': { label: 'Dự án', color: '#38CFFB' },
  'vận hành': { label: 'Vận hành', color: '#FFB224' },
  'cá nhân': { label: 'Cá nhân', color: '#2CE08D' },
};

export const TASK_STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: 'Cần làm', color: '#9AA7C0' },
  doing: { label: 'Đang làm', color: '#38CFFB' },
  done: { label: 'Hoàn thành', color: '#2CE08D' },
};

export const SCORE_LABELS: Record<ScoreLevel, string> = {
  1: 'Rất thấp',
  2: 'Thấp',
  3: 'Trung bình',
  4: 'Cao',
  5: 'Rất cao',
};

export const LOG_TYPES: Record<LogType, { label: string; color: string }> = {
  outcome: { label: 'Kết quả đạt được', color: '#2CE08D' },
  decision: { label: 'Quyết định quan trọng', color: '#B78CFF' },
  unblock: { label: 'Tháo gỡ nút thắt', color: '#FFB224' },
  improve: { label: 'Cải tiến quy trình', color: '#38CFFB' },
};

export const GOAL_COLORS = ['#2CE08D', '#38CFFB', '#B78CFF', '#FFB224', '#FF5468'];

export const EXECUTION_BANDS: ExecutionBand[] = [
  {
    min: 80,
    label: 'Rất tập trung',
    color: '#2CE08D',
    hint: 'Nhịp thực thi đang rất tốt. Giữ bảo vệ khung giờ sâu cho các việc P1–P2 và rà soát lại backlog cuối tuần.',
  },
  {
    min: 60,
    label: 'Ổn định',
    color: '#38CFFB',
    hint: 'Tiến độ bám sát mục tiêu. Hãy dứt điểm các việc P1 còn mở trước khi kéo thêm việc mới vào tuần.',
  },
  {
    min: 40,
    label: 'Cần siết lại',
    color: '#FFB224',
    hint: 'Đang có sự phân tán hoặc trễ hạn nhẹ. Bấm «Tự xếp hạng P1–P4» và chọn lại đúng 3 việc quan trọng nhất hôm nay.',
  },
  {
    min: 0,
    label: 'Quá tải',
    color: '#FF5468',
    hint: 'Nhiều việc ưu tiên cao chưa chuyển động. Hãy tạm hoãn P3–P4, cắt bớt cam kết phụ và tập trung hoàn tất 1 việc P1 trước.',
  },
];

export function bandForExecution(score: number): ExecutionBand {
  return (
    EXECUTION_BANDS.find((b) => score >= b.min) ??
    EXECUTION_BANDS[EXECUTION_BANDS.length - 1]
  );
}

export function computePriorityScore(
  item: Pick<TaskItem, 'impact' | 'urgency'>,
): number {
  return item.impact * item.urgency;
}

export function suggestPriorityTier(
  impact: ScoreLevel,
  urgency: ScoreLevel,
): Priority {
  if ((impact >= 4 && urgency >= 4) || impact * urgency >= 16) return 1;
  if (impact >= 4) return 2;
  if (urgency >= 4) return 3;
  return 4;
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

export function offsetISO(daysFromToday: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  return toISODate(d);
}

export function parseISODate(s: string): Date {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function formatDateVN(s: string): string {
  if (!s) return 'Chưa đặt';
  const d = parseISODate(s);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function formatShortDate(s: string): string {
  if (!s) return '—';
  const d = parseISODate(s);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

export function formatOneDecimal(n: number): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n);
}

export function daysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseISODate(dateStr).getTime() - today.getTime()) / 864e5);
}

export function isTaskOverdue(t: TaskItem): boolean {
  if (t.status === 'done' || !t.dueDate) return false;
  const diff = daysUntil(t.dueDate);
  return diff !== null && diff < 0;
}

export function isTaskDueSoon(t: TaskItem): boolean {
  if (t.status === 'done' || !t.dueDate) return false;
  const diff = daysUntil(t.dueDate);
  return diff !== null && diff >= 0 && diff <= 3;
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

export function seedState(): PriorityRoomState {
  return {
    v: 2,
    startDate: offsetISO(-12),
    northStar:
      'Làm ít việc hơn nhưng tạo tác động lớn hơn: bảo vệ khối giờ tập trung sâu cho việc P1–P2, nói không rõ ràng với việc nhiễu, và khép lại mỗi tuần với kết quả đo lường được.',
    weeklyFocus:
      'Hoàn tất kế hoạch triển khai quý mới, chốt 3 nút thắt dự án chính và cắt giảm ít nhất 2 cuộc họp không cần thiết.',
    nextReview: offsetISO(5),
    view: { p: 'all', status: 'all', category: 'all', sort: 'score' },
    tasks: [
      {
        id: uid(),
        p: 1,
        title: 'Chốt phạm vi & mốc bàn giao cho dự án trọng điểm quý 1',
        note: 'Thống nhất 3 đầu ra bắt buộc và danh sách phần tạm hoãn với các bên liên quan trước cuối tuần.',
        category: 'dự án',
        dueDate: offsetISO(1),
        impact: 5,
        urgency: 5,
        status: 'doing',
      },
      {
        id: uid(),
        p: 1,
        title: 'Xử lý dứt điểm vấn đề chặn tiến độ từ nhóm phụ thuộc',
        note: 'Gửi bản tóm tắt 3 dòng kèm phương án đề xuất để chốt quyết định trong ngày.',
        category: 'vận hành',
        dueDate: offsetISO(0),
        impact: 4,
        urgency: 5,
        status: 'todo',
      },
      {
        id: uid(),
        p: 1,
        title: 'Chuẩn bị tài liệu đánh giá hiệu quả & đề xuất nguồn lực',
        note: 'Nêu rõ số liệu kết quả đạt được, rủi ro nếu giữ nguyên khối lượng và phương án phân bổ lại.',
        category: 'chiến lược',
        dueDate: offsetISO(2),
        impact: 5,
        urgency: 4,
        status: 'todo',
      },
      {
        id: uid(),
        p: 2,
        title: 'Thiết kế lại lịch làm việc tuần với 2 khung giờ sâu mỗi ngày',
        note: 'Khoá 90 phút buổi sáng cho việc P1/P2, gom email & tin nhắn vào 2 mốc cố định trong ngày.',
        category: 'cá nhân',
        dueDate: offsetISO(7),
        impact: 5,
        urgency: 2,
        status: 'todo',
      },
      {
        id: uid(),
        p: 2,
        title: 'Xây template báo cáo tuần 1 trang dùng chung cho cả nhóm',
        note: 'Chỉ giữ 3 mục: Kết quả chính · Nút thắt cần gỡ · Ưu tiên tuần tới.',
        category: 'vận hành',
        dueDate: offsetISO(10),
        impact: 4,
        urgency: 3,
        status: 'todo',
      },
      {
        id: uid(),
        p: 2,
        title: 'Viết bản tổng kết bài học từ dự án vừa hoàn thành',
        note: 'Ghi lại 3 điều làm tốt, 2 điểm cần đổi và 1 nguyên tắc mang sang chu kỳ tới.',
        category: 'chiến lược',
        dueDate: offsetISO(12),
        impact: 4,
        urgency: 2,
        status: 'done',
      },
      {
        id: uid(),
        p: 3,
        title: 'Gom và trả lời hàng loạt các email / yêu cầu nhỏ đang tồn',
        note: 'Đặt timer 45 phút vào cuối buổi chiều, tránh bị cắt ngang suốt cả ngày.',
        category: 'vận hành',
        dueDate: offsetISO(1),
        impact: 2,
        urgency: 4,
        status: 'todo',
      },
      {
        id: uid(),
        p: 3,
        title: 'Cập nhật lại trạng thái tiến độ trên bảng theo dõi chung',
        note: 'Kiểm tra các mục trễ hạn và ghi rõ người phụ trách tiếp theo.',
        category: 'dự án',
        dueDate: offsetISO(2),
        impact: 3,
        urgency: 4,
        status: 'todo',
      },
      {
        id: uid(),
        p: 4,
        title: 'Rà soát & huỷ đăng ký các bản tin, kênh chat gây nhiễu',
        note: 'Chỉ giữ tối đa 3 nguồn thông tin thực sự phục vụ công việc hiện tại.',
        category: 'cá nhân',
        dueDate: '',
        impact: 2,
        urgency: 1,
        status: 'todo',
      },
      {
        id: uid(),
        p: 4,
        title: 'Tìm hiểu công cụ tự động hoá tổng hợp ghi chú cuộc họp',
        note: 'Để dành khi hoàn tất các hạng mục P1–P2 của tuần.',
        category: 'dự án',
        dueDate: '',
        impact: 3,
        urgency: 1,
        status: 'todo',
      },
    ],
    logs: [
      {
        id: uid(),
        date: offsetISO(-1),
        type: 'decision',
        title: 'Thống nhất cắt giảm 2 đầu việc tác động thấp khỏi sprint hiện tại',
        detail:
          'Sau khi đưa bảng điểm Tác động × Khẩn cấp ra thảo luận, cả nhóm đồng ý dời 2 yêu cầu phát sinh sang backlog quý sau.',
        impactNote: 'Giải phóng khoảng 4 giờ tập trung cho mục tiêu chính',
        hours: 4,
      },
      {
        id: uid(),
        date: offsetISO(-3),
        type: 'outcome',
        title: 'Hoàn tất bản đề xuất ưu tiên chu kỳ 90 ngày trước hạn 2 ngày',
        detail:
          'Tóm gọn trên 1 trang gồm mục tiêu, chỉ số đo lường và rủi ro chính để quản lý duyệt nhanh.',
        impactNote: 'Cả nhóm bắt đầu triển khai đúng lịch đầu tuần',
        hours: 3,
      },
      {
        id: uid(),
        date: offsetISO(-6),
        type: 'improve',
        title: 'Chuyển cuộc họp cập nhật trạng thái sang ghi nhận bất đồng bộ',
        detail:
          'Thay buổi họp 45 phút giữa tuần bằng tin nhắn cập nhật ngắn trước 10h sáng.',
        impactNote: 'Tiết kiệm ~1.5 giờ/tuần cho từng thành viên',
        hours: 1.5,
      },
      {
        id: uid(),
        date: offsetISO(-10),
        type: 'unblock',
        title: 'Tháo gỡ vướng mắc dữ liệu đầu vào kéo dài 4 ngày',
        detail:
          'Chủ động họp nhanh 15 phút với hai bên liên quan để chốt định dạng tạm thời thay vì chờ hoàn hảo.',
        impactNote: 'Tránh trễ mốc bàn giao cuối tháng',
        hours: 2,
      },
    ],
    goals: [
      {
        id: uid(),
        title: 'Hoàn thành xuất sắc 3 mục tiêu trọng tâm quý',
        category: 'chiến lược',
        targetDate: offsetISO(78),
        color: '#2CE08D',
        milestones: [
          { id: uid(), text: 'Chốt phạm vi & tiêu chí thành công rõ ràng', done: true },
          { id: uid(), text: 'Hoàn tất mốc kiểm tra giữa chu kỳ đúng hạn', done: false },
          { id: uid(), text: 'Đánh giá tác động thực tế bằng số liệu', done: false },
          { id: uid(), text: 'Trình bày tổng kết và bài học rút ra', done: false },
        ],
      },
      {
        id: uid(),
        title: 'Tối ưu nhịp làm việc sâu & giảm họp dư thừa',
        category: 'vận hành',
        targetDate: offsetISO(45),
        color: '#38CFFB',
        milestones: [
          { id: uid(), text: 'Khoá cố định 2 khung giờ sâu mỗi ngày', done: true },
          { id: uid(), text: 'Cắt giảm hoặc rút ngắn ít nhất 2 cuộc họp lặp', done: true },
          { id: uid(), text: 'Duy trì nhật ký kết quả đều đặn 4 tuần liên tiếp', done: false },
          { id: uid(), text: 'Giảm thời gian xử lý việc phát sinh dưới 25%', done: false },
        ],
      },
      {
        id: uid(),
        title: 'Nâng năng lực ra quyết định & trao đổi rõ ràng',
        category: 'cá nhân',
        targetDate: offsetISO(60),
        color: '#B78CFF',
        milestones: [
          { id: uid(), text: 'Mọi đề xuất quan trọng đều viết theo khung tác động', done: true },
          { id: uid(), text: 'Chủ động rà soát ưu tiên 15 phút mỗi sáng thứ 2', done: false },
          { id: uid(), text: 'Ghi nhận ít nhất 1 cải tiến quy trình mỗi tháng', done: false },
        ],
      },
    ],
    weeklyReview: [
      { id: uid(), text: 'Rà soát tất cả việc P1–P2 còn mở và kiểm tra hạn chót tuần tới', done: false },
      { id: uid(), text: 'Cập nhật lại điểm Tác động × Khẩn cấp cho những việc mới phát sinh', done: false },
      { id: uid(), text: 'Đánh dấu dời lịch, giao lại hoặc bỏ ít nhất 1 việc ít giá trị trong backlog', done: false },
      { id: uid(), text: 'Ghi tối thiểu 1 kết quả hoặc quyết định đáng nhớ vào Nhật ký', done: false },
      { id: uid(), text: 'Chọn trước 3 việc quan trọng nhất cho ngày thứ Hai tuần sau', done: false },
    ],
  };
}

function isPriority(v: unknown): v is Priority {
  return v === 1 || v === 2 || v === 3 || v === 4;
}

function isScoreLevel(v: unknown): v is ScoreLevel {
  return v === 1 || v === 2 || v === 3 || v === 4 || v === 5;
}

function isStatus(v: unknown): v is TaskStatus {
  return v === 'todo' || v === 'doing' || v === 'done';
}

function isCategory(v: unknown): v is TaskCategory {
  return (
    v === 'chiến lược' || v === 'dự án' || v === 'vận hành' || v === 'cá nhân'
  );
}

function isLogType(v: unknown): v is LogType {
  return v === 'outcome' || v === 'decision' || v === 'unblock' || v === 'improve';
}

export function normalizeState(raw: unknown): PriorityRoomState {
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
          const impactNum = clamp(Number(t.impact) || 3, 1, 5);
          const urgencyNum = clamp(Number(t.urgency) || 3, 1, 5);
          return {
            id: String(t.id),
            p: (isPriority(pNum) ? pNum : 1) as Priority,
            title: String(t.title),
            note: typeof t.note === 'string' ? t.note : '',
            category: isCategory(t.category) ? t.category : 'dự án',
            dueDate: typeof t.dueDate === 'string' ? t.dueDate : '',
            impact: (isScoreLevel(impactNum) ? impactNum : 3) as ScoreLevel,
            urgency: (isScoreLevel(urgencyNum) ? urgencyNum : 3) as ScoreLevel,
            status: isStatus(t.status) ? t.status : t.done ? 'done' : 'todo',
          };
        })
    : base.tasks;

  const logs = Array.isArray(o.logs)
    ? o.logs
        .filter(
          (l): l is Record<string, unknown> =>
            Boolean(l && typeof l === 'object' && 'id' in l && 'title' in l && l.title),
        )
        .map((l) => ({
          id: String(l.id),
          date: typeof l.date === 'string' && l.date ? l.date : todayISO(),
          type: isLogType(l.type) ? l.type : 'outcome',
          title: String(l.title),
          detail: typeof l.detail === 'string' ? l.detail : '',
          impactNote: typeof l.impactNote === 'string' ? l.impactNote : '',
          hours: Math.max(0, Number(l.hours) || 0),
        }))
    : base.logs;

  const goals = Array.isArray(o.goals)
    ? o.goals
        .filter(
          (g): g is Record<string, unknown> =>
            Boolean(g && typeof g === 'object' && 'id' in g && 'title' in g && g.title),
        )
        .map((g, idx) => ({
          id: String(g.id),
          title: String(g.title),
          category: isCategory(g.category) ? g.category : 'chiến lược',
          targetDate: typeof g.targetDate === 'string' ? g.targetDate : '',
          color:
            typeof g.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(g.color)
              ? g.color
              : GOAL_COLORS[idx % GOAL_COLORS.length],
          milestones: Array.isArray(g.milestones)
            ? g.milestones
                .filter(
                  (m): m is Record<string, unknown> =>
                    Boolean(m && typeof m === 'object' && 'text' in m && m.text),
                )
                .map((m) => ({
                  id: typeof m.id === 'string' && m.id ? m.id : uid(),
                  text: String(m.text),
                  done: Boolean(m.done),
                }))
            : [],
        }))
    : base.goals;

  const weeklyReview = Array.isArray(o.weeklyReview)
    ? o.weeklyReview
        .filter(
          (r): r is Record<string, unknown> =>
            Boolean(r && typeof r === 'object' && 'text' in r && r.text),
        )
        .map((r) => ({
          id: typeof r.id === 'string' && r.id ? r.id : uid(),
          text: String(r.text),
          done: Boolean(r.done),
        }))
    : base.weeklyReview;

  const rawView = (o.view && typeof o.view === 'object'
    ? o.view
    : {}) as Record<string, unknown>;
  const viewP = ['all', '1', '2', '3', '4'].includes(String(rawView.p))
    ? (String(rawView.p) as PriorityRoomState['view']['p'])
    : 'all';
  const viewStatus = ['all', 'active', 'todo', 'doing', 'done'].includes(
    String(rawView.status),
  )
    ? (String(rawView.status) as PriorityRoomState['view']['status'])
    : 'all';
  const viewCat = ['all', 'chiến lược', 'dự án', 'vận hành', 'cá nhân'].includes(
    String(rawView.category),
  )
    ? (String(rawView.category) as PriorityRoomState['view']['category'])
    : 'all';
  const viewSort = ['score', 'due', 'impact', 'urgency', 'manual'].includes(
    String(rawView.sort),
  )
    ? (String(rawView.sort) as PriorityRoomState['view']['sort'])
    : 'score';

  return {
    v: 2,
    startDate:
      typeof o.startDate === 'string' && o.startDate ? o.startDate : base.startDate,
    northStar: typeof o.northStar === 'string' ? o.northStar : base.northStar,
    weeklyFocus:
      typeof o.weeklyFocus === 'string' ? o.weeklyFocus : base.weeklyFocus,
    nextReview:
      typeof o.nextReview === 'string' && o.nextReview
        ? o.nextReview
        : base.nextReview,
    view: { p: viewP, status: viewStatus, category: viewCat, sort: viewSort },
    tasks,
    logs,
    goals,
    weeklyReview: weeklyReview.length ? weeklyReview : base.weeklyReview,
  };
}
