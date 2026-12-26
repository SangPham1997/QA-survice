<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue';
import { ArrowDown, ArrowUp, Check, Trash2, Wand2, X } from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import {
  GOAL_COLORS,
  LOG_TYPES,
  PRIORITIES,
  SCORE_LABELS,
  TASK_CATEGORIES,
  TASK_STATUS_META,
  suggestPriorityTier,
  todayISO,
} from '../constants';
import type {
  LogType,
  Priority,
  ScoreLevel,
  TaskCategory,
  TaskStatus,
} from '../types';

const {
  drawer,
  state,
  closeDrawer,
  addTask,
  updateTask,
  removeTask,
  moveTaskInLane,
  updateLog,
  removeLog,
  addGoal,
  updateGoal,
  removeGoal,
  pushToast,
} = usePriorityRoom();

const scoreLevels: ScoreLevel[] = [1, 2, 3, 4, 5];

const taskForm = reactive<{
  title: string;
  p: Priority;
  category: TaskCategory;
  dueDate: string;
  impact: ScoreLevel;
  urgency: ScoreLevel;
  status: TaskStatus;
  note: string;
}>({
  title: '',
  p: 1,
  category: 'dự án',
  dueDate: '',
  impact: 4,
  urgency: 4,
  status: 'todo',
  note: '',
});

const logForm = reactive<{
  date: string;
  type: LogType;
  title: string;
  detail: string;
  impactNote: string;
  hours: number;
}>({
  date: todayISO(),
  type: 'outcome',
  title: '',
  detail: '',
  impactNote: '',
  hours: 0,
});

const goalForm = reactive<{
  title: string;
  category: TaskCategory;
  targetDate: string;
  color: string;
}>({
  title: '',
  category: 'chiến lược',
  targetDate: '',
  color: '#2CE08D',
});

const computedScore = computed(() => taskForm.impact * taskForm.urgency);
const suggestedTier = computed(() =>
  suggestPriorityTier(taskForm.impact, taskForm.urgency),
);

const isEditingTask = computed(
  () => drawer.value.open && drawer.value.mode === 'task' && Boolean(drawer.value.taskId),
);

const isEditingGoal = computed(
  () => drawer.value.open && drawer.value.mode === 'goal' && Boolean(drawer.value.goalId),
);

const drawerTitle = computed(() => {
  if (!drawer.value.open) return '';
  if (drawer.value.mode === 'task') {
    return drawer.value.taskId ? 'Chi tiết công việc' : 'Thêm công việc mới';
  }
  if (drawer.value.mode === 'goal') {
    return drawer.value.goalId ? 'Chỉnh sửa mục tiêu' : 'Thêm mục tiêu mới';
  }
  return 'Chỉnh sửa nhật ký';
});

watch(
  drawer,
  (val) => {
    if (!val.open) return;
    if (val.mode === 'task') {
      const existing = val.taskId
        ? state.tasks.find((t) => t.id === val.taskId)
        : null;
      if (existing) {
        taskForm.title = existing.title;
        taskForm.p = existing.p;
        taskForm.category = existing.category;
        taskForm.dueDate = existing.dueDate;
        taskForm.impact = existing.impact;
        taskForm.urgency = existing.urgency;
        taskForm.status = existing.status;
        taskForm.note = existing.note;
      } else {
        taskForm.title = '';
        taskForm.p = val.presetP;
        taskForm.category = 'dự án';
        taskForm.dueDate = '';
        taskForm.impact = val.presetP <= 2 ? 4 : 3;
        taskForm.urgency = val.presetP === 1 || val.presetP === 3 ? 4 : 2;
        taskForm.status = 'todo';
        taskForm.note = '';
      }
    } else if (val.mode === 'log') {
      const existing = state.logs.find((l) => l.id === val.logId);
      if (existing) {
        logForm.date = existing.date;
        logForm.type = existing.type;
        logForm.title = existing.title;
        logForm.detail = existing.detail;
        logForm.impactNote = existing.impactNote;
        logForm.hours = existing.hours;
      }
    } else if (val.mode === 'goal') {
      const existing = val.goalId
        ? state.goals.find((g) => g.id === val.goalId)
        : null;
      if (existing) {
        goalForm.title = existing.title;
        goalForm.category = existing.category;
        goalForm.targetDate = existing.targetDate;
        goalForm.color = existing.color;
      } else {
        goalForm.title = '';
        goalForm.category = 'chiến lược';
        goalForm.targetDate = '';
        goalForm.color = GOAL_COLORS[state.goals.length % GOAL_COLORS.length];
      }
    }
  },
  { immediate: true },
);

function submitTask() {
  if (!drawer.value.open || drawer.value.mode !== 'task') return;
  if (!taskForm.title.trim()) {
    pushToast('Tiêu đề công việc không được để trống.', 'warn');
    return;
  }
  if (drawer.value.taskId) {
    updateTask(drawer.value.taskId, { ...taskForm });
  } else {
    addTask({ ...taskForm });
  }
  closeDrawer();
}

function submitLog() {
  if (!drawer.value.open || drawer.value.mode !== 'log') return;
  if (!logForm.title.trim()) {
    pushToast('Tiêu đề nhật ký không được để trống.', 'warn');
    return;
  }
  updateLog(drawer.value.logId, { ...logForm });
  closeDrawer();
}

function submitGoal() {
  if (!drawer.value.open || drawer.value.mode !== 'goal') return;
  if (!goalForm.title.trim()) {
    pushToast('Tên mục tiêu không được để trống.', 'warn');
    return;
  }
  if (drawer.value.goalId) {
    updateGoal(drawer.value.goalId, { ...goalForm });
  } else {
    addGoal({ ...goalForm });
  }
  closeDrawer();
}

function handleDelete() {
  if (!drawer.value.open) return;
  if (drawer.value.mode === 'task' && drawer.value.taskId) {
    const id = drawer.value.taskId;
    closeDrawer();
    removeTask(id);
  } else if (drawer.value.mode === 'log') {
    const id = drawer.value.logId;
    closeDrawer();
    removeLog(id);
  } else if (drawer.value.mode === 'goal' && drawer.value.goalId) {
    const id = drawer.value.goalId;
    closeDrawer();
    removeGoal(id);
  }
}

function handleMove(dir: -1 | 1) {
  if (!drawer.value.open || drawer.value.mode !== 'task' || !drawer.value.taskId) return;
  moveTaskInLane(drawer.value.taskId, dir);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && drawer.value.open) {
    closeDrawer();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Transition name="fade">
    <div
      v-if="drawer.open"
      class="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]"
      aria-hidden="true"
      @click="closeDrawer"
    />
  </Transition>

  <Transition name="slide-right">
    <aside
      v-if="drawer.open"
      class="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-[460px] flex-col border-l border-line-strong bg-surface shadow-2xl"
      role="dialog"
      aria-modal="true"
      :aria-label="drawerTitle"
    >
      <div class="flex h-14 shrink-0 items-center justify-between border-b border-line px-4 sm:h-16 sm:px-6">
        <h3 class="truncate font-display text-base font-semibold text-ink">{{ drawerTitle }}</h3>
        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
          aria-label="Đóng ngăn kéo"
          @click="closeDrawer"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Task Form -->
      <form
        v-if="drawer.mode === 'task'"
        class="flex min-h-0 flex-1 flex-col"
        @submit.prevent="submitTask"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <label for="dw-task-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tiêu đề công việc
            </label>
            <input
              id="dw-task-title"
              v-model="taskForm.title"
              type="text"
              required
              placeholder="VD: Chốt phạm vi và hạn bàn giao quý mới"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <!-- Impact x Urgency interactive matrix -->
          <div class="space-y-3 rounded-xl border border-line bg-canvas-alt/70 p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-medium text-ink">Chấm điểm ưu tiên</span>
              <span class="font-mono text-sm font-bold text-cyan-soft tabular-nums">
                {{ computedScore }}/25
              </span>
            </div>

            <div>
              <div class="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                <span class="text-ink-muted">Tác động (Impact)</span>
                <span class="font-mono text-ink tabular-nums">
                  {{ taskForm.impact }}/5 · {{ SCORE_LABELS[taskForm.impact] }}
                </span>
              </div>
              <div class="grid grid-cols-5 gap-1.5">
                <button
                  v-for="lv in scoreLevels"
                  :key="`imp-${lv}`"
                  type="button"
                  class="rounded-md border py-2 font-mono text-xs font-semibold tabular-nums transition-colors sm:py-1.5"
                  :class="
                    taskForm.impact === lv
                      ? 'border-emerald-accent bg-emerald-accent text-[#06121F]'
                      : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                  "
                  @click="taskForm.impact = lv"
                >
                  {{ lv }}
                </button>
              </div>
            </div>

            <div>
              <div class="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                <span class="text-ink-muted">Độ khẩn cấp (Urgency)</span>
                <span class="font-mono text-ink tabular-nums">
                  {{ taskForm.urgency }}/5 · {{ SCORE_LABELS[taskForm.urgency] }}
                </span>
              </div>
              <div class="grid grid-cols-5 gap-1.5">
                <button
                  v-for="lv in scoreLevels"
                  :key="`urg-${lv}`"
                  type="button"
                  class="rounded-md border py-2 font-mono text-xs font-semibold tabular-nums transition-colors sm:py-1.5"
                  :class="
                    taskForm.urgency === lv
                      ? 'border-amber-accent bg-amber-accent text-[#06121F]'
                      : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                  "
                  @click="taskForm.urgency = lv"
                >
                  {{ lv }}
                </button>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
              <span class="text-ink-muted">
                Gợi ý tầng:
                <strong
                  class="font-semibold"
                  :style="{ color: PRIORITIES[suggestedTier].color }"
                >
                  P{{ suggestedTier }} · {{ PRIORITIES[suggestedTier].name }}
                </strong>
              </span>
              <button
                v-if="taskForm.p !== suggestedTier"
                type="button"
                class="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-cyan-accent/40 px-2 py-1 text-[11px] font-medium text-cyan-soft hover:bg-cyan-accent/10"
                @click="taskForm.p = suggestedTier"
              >
                <Wand2 class="h-3 w-3" />
                <span>Áp dụng</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <div>
              <label for="dw-task-p" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Tầng ưu tiên
              </label>
              <select
                id="dw-task-p"
                v-model.number="taskForm.p"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
              >
                <option v-for="p in ([1, 2, 3, 4] as Priority[])" :key="p" :value="p">
                  P{{ p }} · {{ PRIORITIES[p].name }}
                </option>
              </select>
            </div>
            <div>
              <label for="dw-task-cat" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Nhóm công việc
              </label>
              <select
                id="dw-task-cat"
                v-model="taskForm.category"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
              >
                <option v-for="(meta, key) in TASK_CATEGORIES" :key="key" :value="key">
                  {{ meta.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <div>
              <label for="dw-task-due" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Hạn chót
              </label>
              <input
                id="dw-task-due"
                v-model="taskForm.dueDate"
                type="date"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 font-mono text-sm text-ink focus:border-cyan-accent focus:outline-none"
              />
            </div>
            <div>
              <label for="dw-task-status" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Trạng thái
              </label>
              <select
                id="dw-task-status"
                v-model="taskForm.status"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
              >
                <option v-for="(meta, key) in TASK_STATUS_META" :key="key" :value="key">
                  {{ meta.label }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label for="dw-task-note" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Ghi chú thực thi
            </label>
            <textarea
              id="dw-task-note"
              v-model="taskForm.note"
              rows="3"
              placeholder="Đầu ra mong đợi, bước đầu tiên, người liên quan..."
              class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div v-if="isEditingTask" class="flex items-center gap-2 pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              @click="handleMove(-1)"
            >
              <ArrowUp class="h-3.5 w-3.5" />
              <span>Dời lên</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              @click="handleMove(1)"
            >
              <ArrowDown class="h-3.5 w-3.5" />
              <span>Dời xuống</span>
            </button>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-3 border-t border-line bg-surface px-4 py-3.5 sm:px-6 sm:py-4">
          <button
            type="submit"
            class="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          >
            <Check class="h-4 w-4" />
            <span>{{ isEditingTask ? 'Lưu thay đổi' : 'Thêm công việc' }}</span>
          </button>
          <button
            v-if="isEditingTask"
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-coral-accent/40 px-3.5 py-2.5 text-sm font-medium text-coral-soft transition-colors hover:bg-coral-accent/15"
            @click="handleDelete"
          >
            <Trash2 class="h-4 w-4" />
            <span>Xoá</span>
          </button>
        </div>
      </form>

      <!-- Log Form -->
      <form
        v-else-if="drawer.mode === 'log'"
        class="flex min-h-0 flex-1 flex-col"
        @submit.prevent="submitLog"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div class="grid grid-cols-1 items-end gap-3 min-[420px]:grid-cols-2">
            <div>
              <label for="dw-log-date" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Ngày ghi nhận
              </label>
              <input
                id="dw-log-date"
                v-model="logForm.date"
                type="date"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 font-mono text-sm text-ink focus:border-cyan-accent focus:outline-none"
              />
            </div>
            <div>
              <label for="dw-log-hours" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Số giờ (đầu tư / tiết kiệm)
              </label>
              <input
                id="dw-log-hours"
                v-model.number="logForm.hours"
                type="number"
                min="0"
                step="0.5"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums focus:border-cyan-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label for="dw-log-type" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Loại ghi nhận
            </label>
            <select
              id="dw-log-type"
              v-model="logForm.type"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            >
              <option v-for="(meta, key) in LOG_TYPES" :key="key" :value="key">
                {{ meta.label }}
              </option>
            </select>
          </div>

          <div>
            <label for="dw-log-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tiêu đề
            </label>
            <input
              id="dw-log-title"
              v-model="logForm.title"
              type="text"
              required
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div>
            <label for="dw-log-detail" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Chi tiết
            </label>
            <textarea
              id="dw-log-detail"
              v-model="logForm.detail"
              rows="4"
              class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div>
            <label for="dw-log-impact" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Kết quả / tác động
            </label>
            <input
              id="dw-log-impact"
              v-model="logForm.impactNote"
              type="text"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-3 border-t border-line bg-surface px-4 py-3.5 sm:px-6 sm:py-4">
          <button
            type="submit"
            class="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          >
            <Check class="h-4 w-4" />
            <span>Lưu thay đổi</span>
          </button>
          <button
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-coral-accent/40 px-3.5 py-2.5 text-sm font-medium text-coral-soft transition-colors hover:bg-coral-accent/15"
            @click="handleDelete"
          >
            <Trash2 class="h-4 w-4" />
            <span>Xoá</span>
          </button>
        </div>
      </form>

      <!-- Goal Form -->
      <form
        v-else-if="drawer.mode === 'goal'"
        class="flex min-h-0 flex-1 flex-col"
        @submit.prevent="submitGoal"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <label for="dw-goal-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tên mục tiêu
            </label>
            <input
              id="dw-goal-title"
              v-model="goalForm.title"
              type="text"
              required
              placeholder="VD: Hoàn thành 3 đầu ra trọng tâm quý 1"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <div>
              <label for="dw-goal-cat" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Nhóm
              </label>
              <select
                id="dw-goal-cat"
                v-model="goalForm.category"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
              >
                <option v-for="(meta, key) in TASK_CATEGORIES" :key="key" :value="key">
                  {{ meta.label }}
                </option>
              </select>
            </div>
            <div>
              <label for="dw-goal-date" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Hạn mục tiêu
              </label>
              <input
                id="dw-goal-date"
                v-model="goalForm.targetDate"
                type="date"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 font-mono text-sm text-ink focus:border-cyan-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span class="mb-2 block text-xs font-medium text-ink-muted">Màu nhận diện</span>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="color in GOAL_COLORS"
                :key="color"
                type="button"
                class="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
                :style="{
                  backgroundColor: color,
                  borderColor: goalForm.color === color ? '#FFFFFF' : 'transparent',
                }"
                :aria-label="`Chọn màu ${color}`"
                @click="goalForm.color = color"
              />
            </div>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-3 border-t border-line bg-surface px-4 py-3.5 sm:px-6 sm:py-4">
          <button
            type="submit"
            class="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          >
            <Check class="h-4 w-4" />
            <span>{{ isEditingGoal ? 'Lưu thay đổi' : 'Thêm mục tiêu' }}</span>
          </button>
          <button
            v-if="isEditingGoal"
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-coral-accent/40 px-3.5 py-2.5 text-sm font-medium text-coral-soft transition-colors hover:bg-coral-accent/15"
            @click="handleDelete"
          >
            <Trash2 class="h-4 w-4" />
            <span>Xoá</span>
          </button>
        </div>
      </form>
    </aside>
  </Transition>
</template>
