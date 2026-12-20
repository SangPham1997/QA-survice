export type Priority = 1 | 2 | 3 | 4;
export type ImpactKey = 'cao' | 'vua' | 'thap';
export type ProofType = 'risk' | 'bug' | 'process' | 'biz';
export type SkillKey = 'playwright' | 'cicd' | 'ai';
export type SortMode = 'manual' | 'impact' | 'week' | 'open';
export type StatusFilter = 'all' | 'open' | 'done';
export type PriorityFilter = 'all' | '1' | '2' | '3' | '4';
export type ProofSortMode = 'new' | 'old' | 'hours';
export type TabId = 'overview' | 'plan' | 'log' | 'skills' | 'exit' | 'advisor';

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
  week: string;
  impact: ImpactKey;
  done: boolean;
}

export interface ProofItem {
  id: string;
  date: string;
  type: ProofType;
  title: string;
  detail: string;
  impact: string;
  hours: number;
}

export interface SkillProgress {
  m: boolean[];
}

export interface FundState {
  saved: number;
  monthly: number;
  target: 3 | 6;
}

export interface CvItem {
  t: string;
  done: boolean;
}

export interface NetworkTouch {
  id: string;
  date: string;
  note: string;
}

export interface ViewPreferences {
  p: PriorityFilter;
  status: StatusFilter;
  sort: SortMode;
}

export interface WarRoomState {
  v: number;
  startDate: string;
  northStar: string;
  weeklyFocus: string;
  nextReview: string;
  view: ViewPreferences;
  tasks: TaskItem[];
  proofs: ProofItem[];
  skills: Record<SkillKey, SkillProgress>;
  fund: FundState;
  cv: CvItem[];
  touches: NetworkTouch[];
}

export interface RiskBand {
  min: number;
  label: string;
  color: string;
  hint: string;
}

export interface RiskBreakdown {
  tasks: number;
  proofs: number;
  skills: number;
  fund: number;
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
  | { open: true; mode: 'proof'; proofId: string };
