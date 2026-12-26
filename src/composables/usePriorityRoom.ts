import { computed, reactive, ref, watch } from 'vue';
import type { User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  logOut,
  missingSupabaseVars,
  signInWithGoogle,
  supabase,
} from '../lib/supabase';
import {
  loadSupabaseWorkspace,
  saveSupabaseWorkspace,
} from '../lib/supabase-workspace';
import {
  STORAGE_KEY,
  bandForExecution,
  clamp,
  computePriorityScore,
  isTaskDueSoon,
  isTaskOverdue,
  isoWeekKey,
  normalizeState,
  parseISODate,
  seedState,
  suggestPriorityTier,
  todayISO,
  uid,
} from '../constants';
import type {
  DrawerState,
  ExecutionBreakdown,
  LogItem,
  LogType,
  Priority,
  PriorityRoomState,
  ScoreLevel,
  TabId,
  TaskCategory,
  TaskItem,
  TaskStatus,
  ToastItem,
} from '../types';

function checkLocalStorage(): boolean {
  try {
    localStorage.setItem('__pr_room_test', '1');
    localStorage.removeItem('__pr_room_test');
    return true;
  } catch {
    return false;
  }
}

const storageAvailable = checkLocalStorage();

function loadInitialState(): PriorityRoomState {
  if (!storageAvailable) return seedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return seedState();
  }
}

export interface AuthProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

function safeHttpsUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function toAuthProfile(user: User): AuthProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    typeof meta['full_name'] === 'string'
      ? meta['full_name']
      : typeof meta['name'] === 'string'
        ? meta['name']
        : '';
  const avatar =
    typeof meta['avatar_url'] === 'string'
      ? meta['avatar_url']
      : typeof meta['picture'] === 'string'
        ? meta['picture']
        : '';
  return {
    uid: user.id,
    email: user.email ?? '',
    displayName: name,
    photoURL: safeHttpsUrl(avatar),
  };
}

const state = reactive<PriorityRoomState>(loadInitialState());
const activeTab = ref<TabId>('overview');
const drawer = ref<DrawerState>({ open: false });
const toasts = ref<ToastItem[]>([]);
const highlightedTaskId = ref<string | null>(null);
const highlightedLogId = ref<string | null>(null);
const currentUser = ref<AuthProfile | null>(null);
const authReady = ref(false);
const authBusy = ref(false);
const syncBusy = ref(false);
const syncError = ref('');
const saveStamp = ref<string>(
  storageAvailable
    ? `Đã lưu trên máy · ${new Date().toLocaleTimeString('vi-VN')}`
    : 'Lưu tạm trong phiên',
);

let isHydratingCloud = false;
let hasCloudLoaded = false;
let cloudSaveTimer: number | null = null;
let authListenerBound = false;
let lastLoadedUid: string | null = null;

function persistLocalOnly() {
  if (storageAvailable) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!currentUser.value) {
        saveStamp.value = `Đã lưu trên máy · ${new Date().toLocaleTimeString('vi-VN')}`;
      }
    } catch {
      if (!currentUser.value) {
        saveStamp.value = 'Không thể ghi bộ nhớ trên máy';
      }
    }
  }
}

function formatSupabaseError(error: unknown, fallback: string): string {
  const errObj =
    error && typeof error === 'object'
      ? (error as { code?: unknown; message?: unknown })
      : {};
  const code = typeof errObj.code === 'string' ? errObj.code : '';
  const rawMsg = typeof errObj.message === 'string' ? errObj.message : '';

  if (code === 'PGRST205' || code === '42P01') {
    return 'Chưa có bảng dữ liệu trên Supabase. Hãy chạy supabase/schema.sql trong SQL Editor.';
  }
  if (code === '22P02' || /invalid input syntax for type integer/i.test(rawMsg)) {
    return 'Bảng Supabase đang dùng schema cũ (kiểu integer). Hãy xoá bảng cũ rồi chạy lại supabase/schema.sql mới.';
  }
  if (code === '42501') {
    return 'Thiếu quyền truy cập bảng Supabase (RLS/GRANT). Hãy chạy lại supabase/schema.sql.';
  }
  if (code) {
    return `${fallback} (${code})`;
  }
  return fallback;
}

async function pushCloudState(): Promise<boolean> {
  if (!currentUser.value || isHydratingCloud || !supabase) return false;
  syncBusy.value = true;
  syncError.value = '';
  saveStamp.value = 'Đang đồng bộ…';
  try {
    await saveSupabaseWorkspace(currentUser.value.uid, state);
    saveStamp.value = `Đã đồng bộ · ${new Date().toLocaleTimeString('vi-VN')}`;
    return true;
  } catch (error: unknown) {
    console.error('Supabase save failed:', error);
    const message = formatSupabaseError(
      error,
      'Chưa lưu được thay đổi lên Supabase. Vui lòng thử lại.',
    );
    syncError.value = message;
    saveStamp.value = 'Chưa đồng bộ được';
    return false;
  } finally {
    syncBusy.value = false;
  }
}

function scheduleCloudSave() {
  if (!currentUser.value || !hasCloudLoaded || isHydratingCloud) return;
  if (cloudSaveTimer !== null) window.clearTimeout(cloudSaveTimer);
  saveStamp.value = 'Đang đồng bộ…';
  cloudSaveTimer = window.setTimeout(() => {
    cloudSaveTimer = null;
    void pushCloudState();
  }, 600);
}

function persistNow() {
  persistLocalOnly();
  scheduleCloudSave();
}

async function loadCloudWorkspace(userId: string) {
  if (!supabase) return;
  syncBusy.value = true;
  syncError.value = '';
  saveStamp.value = 'Đang tải dữ liệu…';
  try {
    const cloudState = await loadSupabaseWorkspace(userId);
    if (cloudState) {
      isHydratingCloud = true;
      Object.assign(state, normalizeState(cloudState));
      persistLocalOnly();
      hasCloudLoaded = true;
      window.setTimeout(() => {
        isHydratingCloud = false;
      }, 0);
      saveStamp.value = `Đã đồng bộ · ${new Date().toLocaleTimeString('vi-VN')}`;
    } else {
      hasCloudLoaded = true;
      const ok = await pushCloudState();
      if (ok) {
        pushToast('Đã lưu dữ liệu hiện tại vào tài khoản Supabase của bạn.', 'ok');
      }
    }
  } catch (error: unknown) {
    console.error('Supabase load failed:', error);
    hasCloudLoaded = false;
    const message = formatSupabaseError(
      error,
      'Không thể tải dữ liệu từ Supabase. Hãy kiểm tra đã chạy supabase/schema.sql chưa.',
    );
    syncError.value = message;
    saveStamp.value = 'Chưa đồng bộ được';
    pushToast(message, 'err');
  } finally {
    syncBusy.value = false;
  }
}

async function retryCloudSync() {
  if (!currentUser.value) return;
  if (!hasCloudLoaded) {
    await loadCloudWorkspace(currentUser.value.uid);
  } else {
    const ok = await pushCloudState();
    if (ok) pushToast('Đã đồng bộ dữ liệu thành công.', 'ok');
  }
}

async function handleGoogleSignIn() {
  if (authBusy.value) return;
  if (!isSupabaseConfigured) {
    pushToast(
      `Thiếu biến môi trường khi build: ${missingSupabaseVars.join(', ')}. Hãy bật Scope "Builds" trên Netlify rồi Clear cache & deploy lại.`,
      'warn',
    );
    return;
  }
  authBusy.value = true;
  syncError.value = '';
  try {
    await signInWithGoogle();
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : '';
    pushToast(
      msg
        ? `Không thể đăng nhập Google: ${msg}`
        : 'Không thể đăng nhập Google lúc này. Vui lòng thử lại.',
      'err',
    );
  } finally {
    authBusy.value = false;
  }
}

async function handleSignOut() {
  if (authBusy.value) return;
  authBusy.value = true;
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  try {
    await logOut();
    pushToast('Đã đăng xuất. Dữ liệu vẫn được giữ trên máy này.', 'ok');
  } catch {
    pushToast('Không thể đăng xuất lúc này. Vui lòng thử lại.', 'err');
  } finally {
    authBusy.value = false;
  }
}

function applySessionUser(user: User | null) {
  authReady.value = true;
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  if (user) {
    const isSameUser = lastLoadedUid === user.id && hasCloudLoaded;
    lastLoadedUid = user.id;
    currentUser.value = toAuthProfile(user);
    if (!isSameUser) {
      void loadCloudWorkspace(user.id);
    }
  } else {
    lastLoadedUid = null;
    currentUser.value = null;
    hasCloudLoaded = false;
    syncError.value = '';
    syncBusy.value = false;
    saveStamp.value = storageAvailable
      ? `Đã lưu trên máy · ${new Date().toLocaleTimeString('vi-VN')}`
      : 'Lưu tạm trong phiên';
  }
}

function bindAuthListener() {
  if (authListenerBound) return;
  authListenerBound = true;
  if (!supabase) {
    authReady.value = true;
    return;
  }
  void supabase.auth.getSession().then(({ data }) => {
    applySessionUser(data.session?.user ?? null);
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    applySessionUser(session?.user ?? null);
  });
}

bindAuthListener();

watch(
  state,
  () => {
    if (isHydratingCloud) return;
    persistNow();
  },
  { deep: true },
);

function flashTask(id: string) {
  highlightedTaskId.value = id;
  window.setTimeout(() => {
    if (highlightedTaskId.value === id) highlightedTaskId.value = null;
  }, 1300);
}

function flashLog(id: string) {
  highlightedLogId.value = id;
  window.setTimeout(() => {
    if (highlightedLogId.value === id) highlightedLogId.value = null;
  }, 1300);
}

function pushToast(
  message: string,
  kind: ToastItem['kind'] = 'ok',
  undo?: () => void,
) {
  const id = uid();
  while (toasts.value.length >= 3) {
    toasts.value.shift();
  }
  toasts.value.push({ id, message, kind, undo });
  window.setTimeout(
    () => {
      dismissToast(id);
    },
    undo ? 6500 : 4000,
  );
}

function dismissToast(id: string) {
  const idx = toasts.value.findIndex((t) => t.id === id);
  if (idx !== -1) toasts.value.splice(idx, 1);
}

function triggerUndo(item: ToastItem) {
  if (!item.undo) return;
  item.undo();
  dismissToast(item.id);
  pushToast('Đã hoàn tác thao tác trước đó.', 'ok');
}

/* Derived metrics */
const taskStats = computed(() => {
  const total = state.tasks.length;
  const done = state.tasks.filter((t) => t.status === 'done').length;
  const doing = state.tasks.filter((t) => t.status === 'doing').length;
  const open = total - done;
  const openP1 = state.tasks.filter((t) => t.p === 1 && t.status !== 'done').length;
  return {
    total,
    done,
    doing,
    open,
    openP1,
    pct: total ? (done / total) * 100 : 0,
  };
});

const overdueCount = computed(() => state.tasks.filter(isTaskOverdue).length);
const dueSoonCount = computed(() => state.tasks.filter(isTaskDueSoon).length);

const topThreeTasks = computed<TaskItem[]>(() =>
  state.tasks
    .filter((t) => t.status !== 'done')
    .slice()
    .sort((a, b) => {
      const scoreDiff = computePriorityScore(b) - computePriorityScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      if (a.p !== b.p) return a.p - b.p;
      const ad = a.dueDate || '9999-99-99';
      const bd = b.dueDate || '9999-99-99';
      return ad.localeCompare(bd);
    })
    .slice(0, 3),
);

const goalStats = computed(() => {
  let totalMilestones = 0;
  let doneMilestones = 0;
  state.goals.forEach((g) => {
    totalMilestones += g.milestones.length;
    doneMilestones += g.milestones.filter((m) => m.done).length;
  });
  return {
    goalsCount: state.goals.length,
    totalMilestones,
    doneMilestones,
    pct: totalMilestones ? (doneMilestones / totalMilestones) * 100 : 0,
  };
});

const logHoursTotal = computed(() =>
  state.logs.reduce((acc, l) => acc + (Number(l.hours) || 0), 0),
);

const logStreakWeeks = computed(() => {
  const weekSet = new Set(state.logs.map((l) => isoWeekKey(parseISODate(l.date))));
  let count = 0;
  const d = new Date();
  for (let i = 0; i < 60; i++) {
    if (weekSet.has(isoWeekKey(d))) {
      count++;
    } else if (i > 0) {
      break;
    }
    d.setDate(d.getDate() - 7);
  }
  return count;
});

const executionParts = computed<ExecutionBreakdown>(() => {
  // 1. P1-P2 weight completion (max 40)
  const coreTasks = state.tasks.filter((t) => t.p === 1 || t.p === 2);
  const coreTotalW = coreTasks.reduce((acc, t) => acc + computePriorityScore(t), 0);
  const coreDoneW = coreTasks
    .filter((t) => t.status === 'done')
    .reduce((acc, t) => acc + computePriorityScore(t), 0);
  const priority = coreTotalW > 0 ? Math.round((coreDoneW / coreTotalW) * 40) : 20;

  // 2. Goal milestone progress (max 25)
  const goals = Math.round((goalStats.value.pct / 100) * 25);

  // 3. Work log habit & impact capture (max 15)
  const logs = Math.min(15, Math.round(state.logs.length * 2.5));

  // 4. On-time discipline (max 20)
  const activeCount = state.tasks.filter((t) => t.status !== 'done').length;
  const onTime =
    activeCount === 0
      ? 20
      : clamp(20 - overdueCount.value * 5 - Math.max(0, taskStats.value.openP1 - 3) * 2, 0, 20);

  return { priority, goals, logs, onTime };
});

const executionScore = computed(() => {
  const p = executionParts.value;
  return clamp(p.priority + p.goals + p.logs + p.onTime, 0, 100);
});

const executionBand = computed(() => bandForExecution(executionScore.value));

const currentDay = computed(() => {
  const start = parseISODate(state.startDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 864e5) + 1;
});

const clampedDay = computed(() => clamp(currentDay.value, 0, 90));

const dayLabel = computed(() => {
  const d = currentDay.value;
  if (d < 1) return 'Chưa bắt đầu';
  if (d > 90) return `Ngày ${d} · tổng kết`;
  return `Ngày ${d}/90`;
});

const weekLabel = computed(() =>
  currentDay.value < 1
    ? 'Chuẩn bị'
    : `W${clamp(Math.ceil(currentDay.value / 7), 1, 13)}`,
);

const phaseInfo = computed(() => {
  const d = currentDay.value;
  if (d <= 30) return { label: 'GĐ 1 · Tập trung cốt lõi', tone: 'info' as const };
  if (d <= 60) return { label: 'GĐ 2 · Tăng tốc thực thi', tone: 'warn' as const };
  if (d <= 90) return { label: 'GĐ 3 · Hoàn tất & rà soát', tone: 'ok' as const };
  return { label: 'Tổng kết chu kỳ', tone: 'ok' as const };
});

const reviewDaysLeft = computed(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round(
    (parseISODate(state.nextReview).getTime() - today.getTime()) / 864e5,
  );
});

/* Drawer controls */
function openTaskDrawer(taskId: string | null = null, presetP: Priority = 1) {
  drawer.value = { open: true, mode: 'task', taskId, presetP };
}

function openLogDrawer(logId: string) {
  drawer.value = { open: true, mode: 'log', logId };
}

function openGoalDrawer(goalId: string | null = null) {
  drawer.value = { open: true, mode: 'goal', goalId };
}

function closeDrawer() {
  drawer.value = { open: false };
}

function jumpToTask(id: string) {
  activeTab.value = 'priorities';
  state.view.p = 'all';
  state.view.category = 'all';
  if (state.view.status === 'done') state.view.status = 'all';
  window.setTimeout(() => flashTask(id), 120);
}

/* Task Actions */
function addTask(payload: {
  title: string;
  p: Priority;
  category: TaskCategory;
  dueDate: string;
  impact: ScoreLevel;
  urgency: ScoreLevel;
  note: string;
  status?: TaskStatus;
}) {
  const item: TaskItem = {
    id: uid(),
    p: payload.p,
    title: payload.title.trim(),
    note: payload.note.trim(),
    category: payload.category,
    dueDate: payload.dueDate || '',
    impact: payload.impact,
    urgency: payload.urgency,
    status: payload.status ?? 'todo',
  };
  state.tasks.unshift(item);
  flashTask(item.id);
  pushToast(`Đã thêm việc vào P${item.p} (điểm ${computePriorityScore(item)}/25).`, 'ok');
}

function updateTask(
  id: string,
  payload: {
    title: string;
    p: Priority;
    category: TaskCategory;
    dueDate: string;
    impact: ScoreLevel;
    urgency: ScoreLevel;
    note: string;
    status: TaskStatus;
  },
) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.title = payload.title.trim();
  task.p = payload.p;
  task.category = payload.category;
  task.dueDate = payload.dueDate || '';
  task.impact = payload.impact;
  task.urgency = payload.urgency;
  task.note = payload.note.trim();
  task.status = payload.status;
  flashTask(id);
  pushToast('Đã cập nhật công việc.', 'ok');
}

function toggleTaskDone(id: string) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.status = task.status === 'done' ? 'todo' : 'done';
  flashTask(id);
}

function removeTask(id: string) {
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = state.tasks.splice(idx, 1);
  pushToast(
    `Đã xoá «${removed.title.slice(0, 38)}${removed.title.length > 38 ? '…' : ''}»`,
    'warn',
    () => {
      state.tasks.splice(clamp(idx, 0, state.tasks.length), 0, removed);
      flashTask(removed.id);
    },
  );
}

function autoTierByScore() {
  const openTasks = state.tasks.filter((t) => t.status !== 'done');
  if (!openTasks.length) {
    pushToast('Không có việc chưa xong để phân tầng.', 'warn');
    return;
  }
  const snapshot = openTasks.map((t) => ({ id: t.id, p: t.p }));
  let changed = 0;
  openTasks.forEach((t) => {
    const nextP = suggestPriorityTier(t.impact, t.urgency);
    if (nextP !== t.p) {
      t.p = nextP;
      changed++;
    }
  });
  if (!changed) {
    pushToast('Tất cả việc đang mở đã nằm đúng tầng theo điểm Tác động × Khẩn cấp.', 'ok');
    return;
  }
  pushToast(`Đã tự xếp lại ${changed} việc theo điểm Tác động × Khẩn cấp.`, 'ok', () => {
    snapshot.forEach((snap) => {
      const found = state.tasks.find((t) => t.id === snap.id);
      if (found) found.p = snap.p;
    });
  });
}

function moveTaskInLane(id: string, dir: -1 | 1) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  const lane = state.tasks.filter((t) => t.p === task.p);
  const li = lane.indexOf(task);
  const ni = li + dir;
  if (ni < 0 || ni >= lane.length) {
    pushToast(`Đã ở ${dir < 0 ? 'đầu' : 'cuối'} tầng P${task.p}.`, 'warn');
    return;
  }
  const target = lane[ni];
  const gi = state.tasks.indexOf(task);
  const ti = state.tasks.indexOf(target);
  state.tasks.splice(gi, 1);
  state.tasks.splice(ti, 0, task);
  flashTask(id);
}

function reorderTaskInLane(dragId: string, targetId: string) {
  if (dragId === targetId) return;
  const a = state.tasks.find((t) => t.id === dragId);
  const b = state.tasks.find((t) => t.id === targetId);
  if (!a || !b || a.p !== b.p) return;
  const from = state.tasks.indexOf(a);
  state.tasks.splice(from, 1);
  const to = state.tasks.indexOf(b);
  state.tasks.splice(to, 0, a);
  flashTask(dragId);
}

function bulkToggleLane(p: Priority, done: boolean) {
  const lane = state.tasks.filter((t) => t.p === p);
  if (!lane.length) return;
  const snapshot = lane.map((t) => ({ id: t.id, status: t.status }));
  lane.forEach((t) => {
    t.status = done ? 'done' : 'todo';
  });
  pushToast(
    `${done ? 'Hoàn thành' : 'Đặt lại'} cả tầng P${p}.`,
    'ok',
    () => {
      snapshot.forEach((snap) => {
        const found = state.tasks.find((t) => t.id === snap.id);
        if (found) found.status = snap.status;
      });
    },
  );
}

/* Work Log Actions */
function addLog(payload: {
  date: string;
  type: LogType;
  title: string;
  detail: string;
  impactNote: string;
  hours: number;
}) {
  const item: LogItem = {
    id: uid(),
    date: payload.date || todayISO(),
    type: payload.type,
    title: payload.title.trim(),
    detail: payload.detail.trim(),
    impactNote: payload.impactNote.trim(),
    hours: Math.max(0, Number(payload.hours) || 0),
  };
  state.logs.unshift(item);
  flashLog(item.id);
  pushToast('Đã lưu vào nhật ký công việc.', 'ok');
}

function updateLog(
  id: string,
  payload: {
    date: string;
    type: LogType;
    title: string;
    detail: string;
    impactNote: string;
    hours: number;
  },
) {
  const log = state.logs.find((l) => l.id === id);
  if (!log) return;
  log.date = payload.date || log.date;
  log.type = payload.type;
  log.title = payload.title.trim();
  log.detail = payload.detail.trim();
  log.impactNote = payload.impactNote.trim();
  log.hours = Math.max(0, Number(payload.hours) || 0);
  flashLog(id);
  pushToast('Đã cập nhật mục nhật ký.', 'ok');
}

function removeLog(id: string) {
  const idx = state.logs.findIndex((l) => l.id === id);
  if (idx < 0) return;
  const [removed] = state.logs.splice(idx, 1);
  pushToast(
    `Đã xoá «${removed.title.slice(0, 36)}${removed.title.length > 36 ? '…' : ''}»`,
    'warn',
    () => {
      state.logs.splice(clamp(idx, 0, state.logs.length), 0, removed);
      flashLog(removed.id);
    },
  );
}

/* Goal Actions */
function addGoal(payload: {
  title: string;
  category: TaskCategory;
  targetDate: string;
  color: string;
}) {
  state.goals.push({
    id: uid(),
    title: payload.title.trim(),
    category: payload.category,
    targetDate: payload.targetDate || '',
    color: payload.color || '#2CE08D',
    milestones: [],
  });
  pushToast('Đã thêm mục tiêu mới.', 'ok');
}

function updateGoal(
  id: string,
  payload: {
    title: string;
    category: TaskCategory;
    targetDate: string;
    color: string;
  },
) {
  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return;
  goal.title = payload.title.trim();
  goal.category = payload.category;
  goal.targetDate = payload.targetDate || '';
  goal.color = payload.color;
  pushToast('Đã cập nhật mục tiêu.', 'ok');
}

function removeGoal(id: string) {
  const idx = state.goals.findIndex((g) => g.id === id);
  if (idx < 0) return;
  const [removed] = state.goals.splice(idx, 1);
  pushToast(
    `Đã xoá mục tiêu «${removed.title.slice(0, 36)}${removed.title.length > 36 ? '…' : ''}»`,
    'warn',
    () => {
      state.goals.splice(clamp(idx, 0, state.goals.length), 0, removed);
    },
  );
}

function addMilestone(goalId: string, text: string) {
  const goal = state.goals.find((g) => g.id === goalId);
  const clean = text.trim();
  if (!goal || !clean) return;
  goal.milestones.push({ id: uid(), text: clean, done: false });
}

function toggleMilestone(goalId: string, milestoneId: string) {
  const goal = state.goals.find((g) => g.id === goalId);
  const ms = goal?.milestones.find((m) => m.id === milestoneId);
  if (ms) ms.done = !ms.done;
}

function removeMilestone(goalId: string, milestoneId: string) {
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return;
  const idx = goal.milestones.findIndex((m) => m.id === milestoneId);
  if (idx >= 0) goal.milestones.splice(idx, 1);
}

/* Weekly Review */
function toggleReviewItem(id: string) {
  const item = state.weeklyReview.find((r) => r.id === id);
  if (item) item.done = !item.done;
}

function resetWeeklyReview() {
  state.weeklyReview.forEach((r) => {
    r.done = false;
  });
  pushToast('Đã đặt lại danh sách rà soát tuần mới.', 'ok');
}

/* Direction */
function saveDirection(payload: {
  northStar: string;
  weeklyFocus: string;
  nextReview: string;
  startDate: string;
}) {
  state.northStar = payload.northStar.trim() || state.northStar;
  state.weeklyFocus = payload.weeklyFocus.trim() || state.weeklyFocus;
  if (payload.nextReview) state.nextReview = payload.nextReview;
  if (payload.startDate) state.startDate = payload.startDate;
  persistNow();
  pushToast('Đã lưu định hướng chu kỳ.', 'ok');
}

/* JSON Backup / Import / Reset */
function exportJsonBackup() {
  const content = JSON.stringify(state, null, 2);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `priority-room-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 400);
  pushToast('Đã tải bản sao lưu JSON.', 'ok');
}

function importJsonBackup(file: File) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || !Array.isArray(parsed.tasks)) {
        throw new Error('invalid-schema');
      }
      Object.assign(state, normalizeState(parsed));
      persistNow();
      pushToast('Đã nhập dữ liệu từ bản sao lưu JSON.', 'ok');
    } catch {
      pushToast('File không hợp lệ — cần bản sao lưu JSON từ Priority Room.', 'err');
    }
  };
  reader.readAsText(file);
}

function resetToSeed() {
  Object.assign(state, seedState());
  persistNow();
  pushToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'ok');
}

export function usePriorityRoom() {
  return {
    state,
    activeTab,
    drawer,
    toasts,
    highlightedTaskId,
    highlightedLogId,
    currentUser,
    authReady,
    authBusy,
    syncBusy,
    syncError,
    saveStamp,
    handleGoogleSignIn,
    handleSignOut,
    retryCloudSync,
    taskStats,
    overdueCount,
    dueSoonCount,
    topThreeTasks,
    goalStats,
    logHoursTotal,
    logStreakWeeks,
    executionParts,
    executionScore,
    executionBand,
    clampedDay,
    dayLabel,
    weekLabel,
    phaseInfo,
    reviewDaysLeft,
    pushToast,
    dismissToast,
    triggerUndo,
    openTaskDrawer,
    openLogDrawer,
    openGoalDrawer,
    closeDrawer,
    jumpToTask,
    addTask,
    updateTask,
    toggleTaskDone,
    removeTask,
    autoTierByScore,
    moveTaskInLane,
    reorderTaskInLane,
    bulkToggleLane,
    addLog,
    updateLog,
    removeLog,
    addGoal,
    updateGoal,
    removeGoal,
    addMilestone,
    toggleMilestone,
    removeMilestone,
    toggleReviewItem,
    resetWeeklyReview,
    saveDirection,
    exportJsonBackup,
    importJsonBackup,
    resetToSeed,
  };
}
