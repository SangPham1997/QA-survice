import type {
  CategoryFilter,
  GoalItem,
  LogItem,
  LogType,
  Priority,
  PriorityFilter,
  PriorityRoomState,
  ReviewItem,
  ScoreLevel,
  SortMode,
  StatusFilter,
  TaskCategory,
  TaskItem,
  TaskStatus,
  ViewPreferences,
} from '../types.ts';

export const VALID_CATEGORIES = new Set<TaskCategory>([
  'chiến lược',
  'dự án',
  'vận hành',
  'cá nhân',
]);
export const VALID_STATUSES = new Set<TaskStatus>(['todo', 'doing', 'done']);
export const VALID_LOG_TYPES = new Set<LogType>([
  'outcome',
  'decision',
  'unblock',
  'improve',
]);
const VALID_PRIORITY_FILTERS = new Set<PriorityFilter>(['all', '1', '2', '3', '4']);
const VALID_STATUS_FILTERS = new Set<StatusFilter>([
  'all',
  'active',
  'todo',
  'doing',
  'done',
]);
const VALID_SORTS = new Set<SortMode>([
  'score',
  'due',
  'impact',
  'urgency',
  'manual',
]);

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/\0/g, '').trim().slice(0, maxLen);
}

function cleanId(val: unknown, fallback: string): string {
  const s = cleanStr(val, 64);
  return s || fallback;
}

function cleanInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanFloat(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanDate(val: unknown, fallback = ''): string {
  const s = cleanStr(val, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

function cleanHexColor(val: unknown, fallback = '#2CE08D'): string {
  const s = cleanStr(val, 16);
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

export function cleanCategory(val: unknown): TaskCategory {
  return VALID_CATEGORIES.has(val as TaskCategory)
    ? (val as TaskCategory)
    : 'dự án';
}

function cleanCategoryFilter(val: unknown): CategoryFilter {
  if (val === 'all') return 'all';
  return VALID_CATEGORIES.has(val as TaskCategory)
    ? (val as TaskCategory)
    : 'all';
}

export function sanitizeWorkspaceState(raw: unknown): PriorityRoomState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const today = new Date().toISOString().slice(0, 10);

  const rawView =
    o['view'] && typeof o['view'] === 'object'
      ? (o['view'] as Record<string, unknown>)
      : {};
  const view: ViewPreferences = {
    p: VALID_PRIORITY_FILTERS.has(rawView['p'] as PriorityFilter)
      ? (rawView['p'] as PriorityFilter)
      : 'all',
    status: VALID_STATUS_FILTERS.has(rawView['status'] as StatusFilter)
      ? (rawView['status'] as StatusFilter)
      : 'all',
    category: cleanCategoryFilter(rawView['category']),
    sort: VALID_SORTS.has(rawView['sort'] as SortMode)
      ? (rawView['sort'] as SortMode)
      : 'score',
  };

  const seenTaskIds = new Set<string>();
  const cleanTasks: TaskItem[] = Array.isArray(o['tasks'])
    ? o['tasks']
        .slice(0, 500)
        .map((t, idx) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          const id = cleanId(item['id'], `task-${idx}`);
          if (seenTaskIds.has(id)) return null;
          seenTaskIds.add(id);
          const title = cleanStr(item['title'], 240);
          if (!title) return null;
          return {
            id,
            p: cleanInt(item['p'], 1, 4, 2) as Priority,
            title,
            note: cleanStr(item['note'], 2000),
            category: cleanCategory(item['category']),
            dueDate: cleanDate(item['dueDate'], ''),
            impact: cleanInt(item['impact'], 1, 5, 3) as ScoreLevel,
            urgency: cleanInt(item['urgency'], 1, 5, 3) as ScoreLevel,
            status: VALID_STATUSES.has(item['status'] as TaskStatus)
              ? (item['status'] as TaskStatus)
              : 'todo',
          };
        })
        .filter((t): t is TaskItem => t !== null)
    : [];

  const seenLogIds = new Set<string>();
  const cleanLogs: LogItem[] = Array.isArray(o['logs'])
    ? o['logs']
        .slice(0, 500)
        .map((l, idx) => {
          const item = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>;
          const id = cleanId(item['id'], `log-${idx}`);
          if (seenLogIds.has(id)) return null;
          seenLogIds.add(id);
          const title = cleanStr(item['title'], 240);
          if (!title) return null;
          return {
            id,
            date: cleanDate(item['date'], today),
            type: VALID_LOG_TYPES.has(item['type'] as LogType)
              ? (item['type'] as LogType)
              : 'outcome',
            title,
            detail: cleanStr(item['detail'], 2000),
            impactNote: cleanStr(item['impactNote'], 500),
            hours: cleanFloat(item['hours'], 0, 500, 0),
          };
        })
        .filter((l): l is LogItem => l !== null)
    : [];

  const seenGoalIds = new Set<string>();
  const seenMsIds = new Set<string>();
  const cleanGoals: GoalItem[] = Array.isArray(o['goals'])
    ? o['goals']
        .slice(0, 50)
        .map((g, gIdx) => {
          const item = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
          const id = cleanId(item['id'], `goal-${gIdx}`);
          if (seenGoalIds.has(id)) return null;
          seenGoalIds.add(id);
          const title = cleanStr(item['title'], 200);
          if (!title) return null;
          const milestones = Array.isArray(item['milestones'])
            ? item['milestones']
                .slice(0, 50)
                .map((m, mIdx) => {
                  const ms = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
                  const msId = cleanId(ms['id'], `${id}-ms-${mIdx}`);
                  if (seenMsIds.has(msId)) return null;
                  seenMsIds.add(msId);
                  const text = cleanStr(ms['text'], 240);
                  if (!text) return null;
                  return { id: msId, text, done: Boolean(ms['done']) };
                })
                .filter((m): m is { id: string; text: string; done: boolean } => m !== null)
            : [];
          return {
            id,
            title,
            category: cleanCategory(item['category']),
            targetDate: cleanDate(item['targetDate'], ''),
            color: cleanHexColor(item['color'], '#2CE08D'),
            milestones,
          };
        })
        .filter((g): g is GoalItem => g !== null)
    : [];

  const seenReviewIds = new Set<string>();
  const cleanReviews: ReviewItem[] = Array.isArray(o['weeklyReview'])
    ? o['weeklyReview']
        .slice(0, 50)
        .map((r, idx) => {
          const item = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
          const id = cleanId(item['id'], `rev-${idx}`);
          if (seenReviewIds.has(id)) return null;
          seenReviewIds.add(id);
          const text = cleanStr(item['text'], 240);
          if (!text) return null;
          return { id, text, done: Boolean(item['done']) };
        })
        .filter((r): r is ReviewItem => r !== null)
    : [];

  return {
    v: 1,
    startDate: cleanDate(o['startDate'], today),
    northStar: cleanStr(o['northStar'], 600, ''),
    weeklyFocus: cleanStr(o['weeklyFocus'], 300, ''),
    nextReview: cleanDate(o['nextReview'], today),
    view,
    tasks: cleanTasks,
    logs: cleanLogs,
    goals: cleanGoals,
    weeklyReview: cleanReviews,
  };
}
