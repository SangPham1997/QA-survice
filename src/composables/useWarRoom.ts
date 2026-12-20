import { computed, reactive, ref, watch } from 'vue';
import {
  IMPACT_META,
  RISK_BANDS,
  SKILLS_META,
  STORAGE_KEY,
  bandForScore,
  clamp,
  isoWeekKey,
  normalizeState,
  parseISODate,
  seedState,
  todayISO,
  uid,
} from '../constants';
import type {
  DrawerState,
  ImpactKey,
  Priority,
  ProofItem,
  ProofType,
  RiskBreakdown,
  SkillKey,
  TabId,
  TaskItem,
  ToastItem,
  WarRoomState,
} from '../types';

function checkLocalStorage(): boolean {
  try {
    localStorage.setItem('__qa_wr_test', '1');
    localStorage.removeItem('__qa_wr_test');
    return true;
  } catch {
    return false;
  }
}

const storageAvailable = checkLocalStorage();

function loadInitialState(): WarRoomState {
  if (!storageAvailable) return seedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return seedState();
  }
}

const state = reactive<WarRoomState>(loadInitialState());
const activeTab = ref<TabId>('overview');
const drawer = ref<DrawerState>({ open: false });
const toasts = ref<ToastItem[]>([]);
const highlightedTaskId = ref<string | null>(null);
const highlightedProofId = ref<string | null>(null);
const saveStamp = ref<string>(
  storageAvailable
    ? `Đã lưu cục bộ · ${new Date().toLocaleTimeString('vi-VN')}`
    : 'Lưu tạm trong phiên',
);
const lastBandIndex = ref<number | null>(null);

function persistNow() {
  if (storageAvailable) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      saveStamp.value = `Đã lưu cục bộ · ${new Date().toLocaleTimeString('vi-VN')}`;
    } catch {
      saveStamp.value = 'Không thể ghi bộ nhớ cục bộ';
    }
  }
}

watch(
  state,
  () => {
    persistNow();
  },
  { deep: true },
);

function flashTask(id: string) {
  highlightedTaskId.value = id;
  window.setTimeout(() => {
    if (highlightedTaskId.value === id) highlightedTaskId.value = null;
  }, 1200);
}

function flashProof(id: string) {
  highlightedProofId.value = id;
  window.setTimeout(() => {
    if (highlightedProofId.value === id) highlightedProofId.value = null;
  }, 1200);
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

const fundMonths = computed(() =>
  state.fund.monthly > 0 ? state.fund.saved / state.fund.monthly : 0,
);

const riskParts = computed<RiskBreakdown>(() => {
  const tasks = Math.min(
    45,
    state.tasks
      .filter((x) => x.done)
      .reduce((acc, x) => acc + (IMPACT_META[x.impact]?.weight ?? 2), 0),
  );
  const proofs = Math.min(12, state.proofs.length * 1.5);
  const skills = Math.min(
    15,
    (Object.keys(SKILLS_META) as SkillKey[]).reduce(
      (acc, k) => acc + state.skills[k].m.filter(Boolean).length,
      0,
    ),
  );
  const fund = Math.min(9, Math.min(6, fundMonths.value) * 1.5);
  return { tasks, proofs, skills, fund };
});

const riskScore = computed(() => {
  const p = riskParts.value;
  return clamp(Math.round(78 - p.tasks - p.proofs - p.skills - p.fund), 8, 100);
});

const riskBand = computed(() => bandForScore(riskScore.value));

watch(
  riskBand,
  (band) => {
    const idx = RISK_BANDS.indexOf(band);
    if (lastBandIndex.value !== null && idx > lastBandIndex.value) {
      pushToast(`Rủi ro hạ xuống mức ${band.label} — tiếp tục giữ nhịp.`, 'ok');
    }
    lastBandIndex.value = idx;
  },
  { immediate: true },
);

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
  if (d <= 28) return { label: 'GĐ 1 · Sống sót', tone: 'hot' as const };
  if (d <= 60) return { label: 'GĐ 2 · Bằng chứng', tone: 'warn' as const };
  if (d <= 90) return { label: 'GĐ 3 · Định vị', tone: 'info' as const };
  return { label: 'Tổng kết 90 ngày', tone: 'ok' as const };
});

const reviewDaysLeft = computed(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseISODate(state.nextReview).getTime() - today.getTime()) / 864e5);
});

const nextTask = computed<TaskItem | null>(() => {
  const open = state.tasks.filter((t) => !t.done);
  if (!open.length) return null;
  return open
    .slice()
    .sort(
      (a, b) => a.p - b.p || IMPACT_META[b.impact].weight - IMPACT_META[a.impact].weight,
    )[0];
});

const taskStats = computed(() => {
  const total = state.tasks.length;
  const done = state.tasks.filter((t) => t.done).length;
  return { total, done, open: total - done, pct: total ? (done / total) * 100 : 0 };
});

const proofHoursTotal = computed(() =>
  state.proofs.reduce((acc, p) => acc + (Number(p.hours) || 0), 0),
);

const proofStreakWeeks = computed(() => {
  const weekSet = new Set(state.proofs.map((p) => isoWeekKey(parseISODate(p.date))));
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

const weeklyTouchesCount = computed(() => {
  const wk = isoWeekKey(new Date());
  return state.touches.filter((t) => isoWeekKey(parseISODate(t.date)) === wk).length;
});

const skillMilestonesDone = computed(() =>
  (Object.keys(SKILLS_META) as SkillKey[]).reduce(
    (acc, k) => acc + state.skills[k].m.filter(Boolean).length,
    0,
  ),
);

/* Actions */
function openTaskDrawer(taskId: string | null = null, presetP: Priority = 1) {
  drawer.value = { open: true, mode: 'task', taskId, presetP };
}

function openProofDrawer(proofId: string) {
  drawer.value = { open: true, mode: 'proof', proofId };
}

function closeDrawer() {
  drawer.value = { open: false };
}

function jumpToTask(id: string) {
  activeTab.value = 'plan';
  state.view.p = 'all';
  if (state.view.status === 'done') state.view.status = 'all';
  window.setTimeout(() => flashTask(id), 120);
}

function addTask(payload: {
  title: string;
  p: Priority;
  week: string;
  impact: ImpactKey;
  note: string;
}) {
  const item: TaskItem = {
    id: uid(),
    p: payload.p,
    title: payload.title.trim(),
    week: payload.week.trim() || 'W1',
    impact: payload.impact,
    note: payload.note.trim(),
    done: false,
  };
  state.tasks.push(item);
  flashTask(item.id);
  pushToast(`Đã thêm việc vào P${item.p}.`, 'ok');
}

function updateTask(
  id: string,
  payload: {
    title: string;
    p: Priority;
    week: string;
    impact: ImpactKey;
    note: string;
    done: boolean;
  },
) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.title = payload.title.trim();
  task.p = payload.p;
  task.week = payload.week.trim() || 'W1';
  task.impact = payload.impact;
  task.note = payload.note.trim();
  task.done = payload.done;
  flashTask(id);
  pushToast('Đã cập nhật công việc.', 'ok');
}

function toggleTask(id: string) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.done = !task.done;
  flashTask(id);
}

function removeTask(id: string) {
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = state.tasks.splice(idx, 1);
  pushToast(`Đã xoá «${removed.title.slice(0, 40)}${removed.title.length > 40 ? '…' : ''}»`, 'warn', () => {
    state.tasks.splice(clamp(idx, 0, state.tasks.length), 0, removed);
    flashTask(removed.id);
  });
}

function moveTaskInLane(id: string, dir: -1 | 1) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  const lane = state.tasks.filter((t) => t.p === task.p);
  const li = lane.indexOf(task);
  const ni = li + dir;
  if (ni < 0 || ni >= lane.length) {
    pushToast(`Đã ở ${dir < 0 ? 'đầu' : 'cuối'} nhóm P${task.p}.`, 'warn');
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
  const snapshot = lane.map((t) => ({ id: t.id, done: t.done }));
  lane.forEach((t) => {
    t.done = done;
  });
  pushToast(
    `${done ? 'Đánh dấu hoàn thành' : 'Bỏ đánh dấu'} cả nhóm P${p}.`,
    'ok',
    () => {
      snapshot.forEach((snap) => {
        const found = state.tasks.find((t) => t.id === snap.id);
        if (found) found.done = snap.done;
      });
    },
  );
}

function addProof(payload: {
  date: string;
  type: ProofType;
  title: string;
  detail: string;
  impact: string;
  hours: number;
}) {
  const item: ProofItem = {
    id: uid(),
    date: payload.date || todayISO(),
    type: payload.type,
    title: payload.title.trim(),
    detail: payload.detail.trim(),
    impact: payload.impact.trim(),
    hours: Math.max(0, Number(payload.hours) || 0),
  };
  state.proofs.unshift(item);
  flashProof(item.id);
  pushToast('Đã ghi bằng chứng mới — rủi ro giảm tiếp.', 'ok');
}

function updateProof(
  id: string,
  payload: {
    date: string;
    type: ProofType;
    title: string;
    detail: string;
    impact: string;
    hours: number;
  },
) {
  const proof = state.proofs.find((p) => p.id === id);
  if (!proof) return;
  proof.date = payload.date || proof.date;
  proof.type = payload.type;
  proof.title = payload.title.trim();
  proof.detail = payload.detail.trim();
  proof.impact = payload.impact.trim();
  proof.hours = Math.max(0, Number(payload.hours) || 0);
  flashProof(id);
  pushToast('Đã cập nhật bằng chứng.', 'ok');
}

function removeProof(id: string) {
  const idx = state.proofs.findIndex((p) => p.id === id);
  if (idx < 0) return;
  const [removed] = state.proofs.splice(idx, 1);
  pushToast(
    `Đã xoá bằng chứng «${removed.title.slice(0, 36)}${removed.title.length > 36 ? '…' : ''}»`,
    'warn',
    () => {
      state.proofs.splice(clamp(idx, 0, state.proofs.length), 0, removed);
      flashProof(removed.id);
    },
  );
}

function toggleSkillMilestone(key: SkillKey, idx: number) {
  if (!state.skills[key]) return;
  state.skills[key].m[idx] = !state.skills[key].m[idx];
}

function toggleCvItem(idx: number) {
  if (!state.cv[idx]) return;
  state.cv[idx].done = !state.cv[idx].done;
}

function addNetworkTouch(noteInput: string) {
  const note = noteInput.trim() || 'Chạm mạng lưới (LinkedIn / nhắn tin)';
  state.touches.unshift({ id: uid(), date: todayISO(), note });
  pushToast('Đã ghi 1 lần chạm mạng lưới.', 'ok');
}

function removeNetworkTouch(id: string) {
  const idx = state.touches.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = state.touches.splice(idx, 1);
  pushToast('Đã xoá lần chạm mạng lưới.', 'warn', () => {
    state.touches.splice(clamp(idx, 0, state.touches.length), 0, removed);
  });
}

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
  pushToast('Đã lưu định hướng 90 ngày.', 'ok');
}

function exportJsonBackup() {
  const content = JSON.stringify(state, null, 2);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `qa-warroom-backup-${todayISO()}.json`;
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
      if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.proofs)) {
        throw new Error('invalid-schema');
      }
      const next = normalizeState(parsed);
      Object.assign(state, next);
      persistNow();
      pushToast('Đã nhập dữ liệu từ bản sao lưu JSON.', 'ok');
    } catch {
      pushToast('File không hợp lệ — cần bản sao lưu JSON từ QA War Room.', 'err');
    }
  };
  reader.readAsText(file);
}

function resetToSeed() {
  Object.assign(state, seedState());
  persistNow();
  pushToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'ok');
}

export function useWarRoom() {
  return {
    state,
    activeTab,
    drawer,
    toasts,
    highlightedTaskId,
    highlightedProofId,
    saveStamp,
    storageAvailable,
    fundMonths,
    riskParts,
    riskScore,
    riskBand,
    currentDay,
    clampedDay,
    dayLabel,
    weekLabel,
    phaseInfo,
    reviewDaysLeft,
    nextTask,
    taskStats,
    proofHoursTotal,
    proofStreakWeeks,
    weeklyTouchesCount,
    skillMilestonesDone,
    pushToast,
    dismissToast,
    triggerUndo,
    openTaskDrawer,
    openProofDrawer,
    closeDrawer,
    jumpToTask,
    addTask,
    updateTask,
    toggleTask,
    removeTask,
    moveTaskInLane,
    reorderTaskInLane,
    bulkToggleLane,
    addProof,
    updateProof,
    removeProof,
    toggleSkillMilestone,
    toggleCvItem,
    addNetworkTouch,
    removeNetworkTouch,
    saveDirection,
    exportJsonBackup,
    importJsonBackup,
    resetToSeed,
  };
}
