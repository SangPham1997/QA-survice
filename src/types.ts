export type Priority = 1 | 2 | 3 | 4;
export type ScoreLevel = 1 | 2 | 3 | 4 | 5;
export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskCategory = 'chiến lược' | 'dự án' | 'vận hành' | 'cá nhân';
export type LogType = 'outcome' | 'decision' | 'unblock' | 'improve';
export type SortMode = 'score' | 'due' | 'impact' | 'urgency' | 'manual';
export type StatusFilter = 'all' | 'active' | 'todo' | 'doing' | 'done';
export type PriorityFilter = 'all' | '1' | '2' | '3' | '4';
export type CategoryFilter = 'all' | TaskCategory;
export type LogSortMode = 'new' | 'old' | 'hours';
export type TabId = 'overview' | 'priorities' | 'log' | 'goals' | 'advisor';

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  p: Priority;
  title: string;
  note: string;
  category: TaskCategory;
  dueDate: string; // YYYY-MM-DD or ''
  impact: ScoreLevel; // 1..5
  urgency: ScoreLevel; // 1..5
  status: TaskStatus;
}

export interface LogItem {
  id: string;
  date: string;
  type: LogType;
  title: string;
  detail: string;
  impactNote: string;
  hours: number;
}

export interface GoalMilestone {
  id: string;
  text: string;
  done: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  category: TaskCategory;
  targetDate: string;
  color: string;
  milestones: GoalMilestone[];
}

export interface ReviewItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ViewPreferences {
  p: PriorityFilter;
  status: StatusFilter;
  category: CategoryFilter;
  sort: SortMode;
}

export interface PriorityRoomState {
  v: number;
  startDate: string;
  northStar: string;
  weeklyFocus: string;
  nextReview: string;
  view: ViewPreferences;
  tasks: TaskItem[];
  logs: LogItem[];
  goals: GoalItem[];
  weeklyReview: ReviewItem[];
}

export interface ExecutionBand {
  min: number;
  label: string;
  color: string;
  hint: string;
}

export interface ExecutionBreakdown {
  priority: number; // max 40
  goals: number; // max 25
  logs: number; // max 15
  onTime: number; // max 20
}

export interface ToastItem {
  id: string;
  message: string;
  kind: 'ok' | 'warn' | 'err';
  undo?: () => void;
}

export type DrawerState =
  | { open: false }
  | { open: true; mode: 'task'; taskId: string | null; presetP: Priority }
  | { open: true; mode: 'log'; logId: string }
  | { open: true; mode: 'goal'; goalId: string | null };
