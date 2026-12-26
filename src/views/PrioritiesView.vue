<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  CheckCheck,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wand2,
} from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import {
  PRIORITIES,
  TASK_CATEGORIES,
  TASK_STATUS_META,
  computePriorityScore,
  formatShortDate,
  isTaskDueSoon,
  isTaskOverdue,
} from '../constants';
import type {
  CategoryFilter,
  Priority,
  PriorityFilter,
  StatusFilter,
  TaskItem,
} from '../types';

const {
  state,
  highlightedTaskId,
  overdueCount,
  dueSoonCount,
  toggleTaskDone,
  openTaskDrawer,
  removeTask,
  autoTierByScore,
  bulkToggleLane,
  reorderTaskInLane,
} = usePriorityRoom();

const searchQuery = ref('');
const dueFilterOnly = ref(false);
const searchInputRef = ref<HTMLInputElement | null>(null);
const dragId = ref<string | null>(null);
const dragOverId = ref<string | null>(null);

const canDrag = computed(
  () =>
    state.view.sort === 'manual' &&
    !searchQuery.value.trim() &&
    state.view.status === 'all' &&
    state.view.category === 'all' &&
    !dueFilterOnly.value,
);

const priorityTabs: Array<{ value: PriorityFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: '1', label: 'P1' },
  { value: '2', label: 'P2' },
  { value: '3', label: 'P3' },
  { value: '4', label: 'P4' },
];

const statusTabs: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Mọi trạng thái' },
  { value: 'active', label: 'Chưa xong' },
  { value: 'doing', label: 'Đang làm' },
  { value: 'done', label: 'Hoàn thành' },
];

const categoryTabs: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'Mọi nhóm' },
  { value: 'chiến lược', label: 'Chiến lược' },
  { value: 'dự án', label: 'Dự án' },
  { value: 'vận hành', label: 'Vận hành' },
  { value: 'cá nhân', label: 'Cá nhân' },
];

const visibleLanes = computed<Priority[]>(() => {
  if (state.view.p === 'all') return [1, 2, 3, 4];
  return [Number(state.view.p) as Priority];
});

function laneAllTasks(p: Priority): TaskItem[] {
  return state.tasks.filter((t) => t.p === p);
}

function laneDoneCount(p: Priority): number {
  return state.tasks.filter((t) => t.p === p && t.status === 'done').length;
}

function laneVisibleTasks(p: Priority): TaskItem[] {
  let arr = state.tasks.filter((t) => t.p === p);
  if (state.view.status === 'active') arr = arr.filter((t) => t.status !== 'done');
  else if (state.view.status === 'doing') arr = arr.filter((t) => t.status === 'doing');
  else if (state.view.status === 'todo') arr = arr.filter((t) => t.status === 'todo');
  else if (state.view.status === 'done') arr = arr.filter((t) => t.status === 'done');

  if (state.view.category !== 'all') {
    arr = arr.filter((t) => t.category === state.view.category);
  }
  if (dueFilterOnly.value) {
    arr = arr.filter((t) => isTaskOverdue(t) || isTaskDueSoon(t));
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    arr = arr.filter((t) =>
      `${t.title} ${t.note} ${t.category}`.toLowerCase().includes(q),
    );
  }

  const sort = state.view.sort;
  if (sort === 'score') {
    arr = arr
      .slice()
      .sort(
        (a, b) =>
          Number(a.status === 'done') - Number(b.status === 'done') ||
          computePriorityScore(b) - computePriorityScore(a) ||
          b.impact - a.impact,
      );
  } else if (sort === 'due') {
    arr = arr.slice().sort((a, b) => {
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (b.status === 'done' && a.status !== 'done') return -1;
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });
  } else if (sort === 'impact') {
    arr = arr
      .slice()
      .sort(
        (a, b) =>
          Number(a.status === 'done') - Number(b.status === 'done') ||
          b.impact - a.impact ||
          b.urgency - a.urgency,
      );
  } else if (sort === 'urgency') {
    arr = arr
      .slice()
      .sort(
        (a, b) =>
          Number(a.status === 'done') - Number(b.status === 'done') ||
          b.urgency - a.urgency ||
          b.impact - a.impact,
      );
  }
  return arr;
}

function applyPreset(preset: 'now' | 'due' | 'done' | 'reset') {
  dueFilterOnly.value = false;
  if (preset === 'now') {
    state.view.p = 'all';
    state.view.status = 'active';
    state.view.category = 'all';
    state.view.sort = 'score';
  } else if (preset === 'due') {
    state.view.p = 'all';
    state.view.status = 'active';
    state.view.category = 'all';
    state.view.sort = 'due';
    dueFilterOnly.value = true;
  } else if (preset === 'done') {
    state.view.p = 'all';
    state.view.status = 'done';
    state.view.category = 'all';
    state.view.sort = 'score';
  } else {
    state.view.p = 'all';
    state.view.status = 'all';
    state.view.category = 'all';
    state.view.sort = 'score';
    searchQuery.value = '';
  }
}

function scoreToneClass(score: number): string {
  if (score >= 16) return 'text-coral-soft';
  if (score >= 10) return 'text-emerald-soft';
  if (score >= 6) return 'text-amber-soft';
  return 'text-ink-faint';
}

function dueLabel(task: TaskItem): string {
  if (!task.dueDate) return '';
  if (isTaskOverdue(task)) return `Quá hạn ${formatShortDate(task.dueDate)}`;
  return `Hạn ${formatShortDate(task.dueDate)}`;
}

function onDragStart(e: DragEvent, task: TaskItem) {
  if (!canDrag.value) {
    e.preventDefault();
    return;
  }
  dragId.value = task.id;
  if (e.dataTransfer) {
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  }
}

function onDragOver(e: DragEvent, task: TaskItem) {
  if (!dragId.value || dragId.value === task.id) return;
  const source = state.tasks.find((t) => t.id === dragId.value);
  if (!source || source.p !== task.p) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  dragOverId.value = task.id;
}

function onDrop(e: DragEvent, task: TaskItem) {
  if (!dragId.value) return;
  e.preventDefault();
  reorderTaskInLane(dragId.value, task.id);
  dragId.value = null;
  dragOverId.value = null;
}

function onDragEnd() {
  dragId.value = null;
  dragOverId.value = null;
}

function onSlashKey(e: KeyboardEvent) {
  if (e.key !== '/') return;
  const tag = (document.activeElement?.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  e.preventDefault();
  searchInputRef.value?.focus();
}

onMounted(() => window.addEventListener('keydown', onSlashKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onSlashKey));
</script>

<template>
  <div class="space-y-5">
    <!-- Toolbar -->
    <div class="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
      <div class="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <!-- Search -->
        <div class="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1 sm:max-w-xs">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            ref="searchInputRef"
            v-model="searchQuery"
            type="text"
            placeholder="Tìm việc… (phím /)"
            aria-label="Tìm công việc"
            class="w-full rounded-lg border border-line bg-canvas-alt py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <!-- Tier tabs -->
        <div class="flex w-full max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-line bg-canvas-alt p-1 sm:w-auto">
          <button
            v-for="tab in priorityTabs"
            :key="tab.value"
            type="button"
            class="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:py-1"
            :class="
              state.view.p === tab.value
                ? 'bg-surface-elevated text-ink'
                : 'text-ink-muted hover:text-ink'
            "
            @click="state.view.p = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Status tabs -->
        <div class="flex w-full max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-line bg-canvas-alt p-1 sm:w-auto">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            class="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:py-1"
            :class="
              state.view.status === tab.value
                ? 'bg-surface-elevated text-ink'
                : 'text-ink-muted hover:text-ink'
            "
            @click="state.view.status = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:w-auto sm:items-center sm:gap-2.5">
          <select
            v-model="state.view.category"
            aria-label="Lọc nhóm công việc"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink focus:border-cyan-accent focus:outline-none sm:w-auto"
          >
            <option v-for="cat in categoryTabs" :key="cat.value" :value="cat.value">
              {{ cat.label }}
            </option>
          </select>

          <select
            v-model="state.view.sort"
            aria-label="Sắp xếp công việc"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink focus:border-cyan-accent focus:outline-none sm:w-auto"
          >
            <option value="score">Điểm ưu tiên cao nhất</option>
            <option value="due">Hạn chót gần nhất</option>
            <option value="impact">Tác động cao nhất</option>
            <option value="urgency">Độ khẩn cao nhất</option>
            <option value="manual">Thứ tự của bạn</option>
          </select>
        </div>
      </div>

      <!-- Presets & auto-tier action -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-coral-accent/60 hover:text-coral-soft"
            @click="applyPreset('now')"
          >
            Làm ngay
          </button>
          <button
            type="button"
            class="whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
            :class="
              dueFilterOnly
                ? 'border-amber-accent bg-amber-accent/15 text-amber-soft'
                : 'border-line bg-canvas-alt text-ink-muted hover:border-amber-accent/60 hover:text-amber-soft'
            "
            @click="applyPreset('due')"
          >
            Sắp / quá hạn ({{ overdueCount + dueSoonCount }})
          </button>
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-emerald-accent/60 hover:text-emerald-soft"
            @click="applyPreset('done')"
          >
            Hoàn thành
          </button>
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            @click="applyPreset('reset')"
          >
            Xoá bộ lọc
          </button>
        </div>

        <button
          type="button"
          class="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-accent/45 bg-cyan-accent/10 px-3 py-2 text-xs font-semibold text-cyan-soft transition-colors hover:bg-cyan-accent/20 sm:w-auto sm:py-1.5"
          @click="autoTierByScore"
        >
          <Wand2 class="h-3.5 w-3.5" />
          <span>Tự xếp hạng P1–P4</span>
        </button>
      </div>
    </div>

    <!-- Formula guide line -->
    <p class="px-1 text-xs text-ink-faint">
      Công thức: <span class="font-mono text-ink-muted">Điểm = Tác động (T, 1–5) × Khẩn cấp (K, 1–5)</span>
      · P1 (T≥4 & K≥4 hoặc điểm ≥16) · P2 (T≥4) · P3 (K≥4) · P4 (còn lại).
      <span v-if="!canDrag"> Chọn «Thứ tự của bạn» và xoá bộ lọc để kéo thả.</span>
    </p>

    <!-- 4 Priority Lanes -->
    <div
      class="grid items-start gap-4"
      :class="
        visibleLanes.length === 1
          ? 'grid-cols-1 max-w-3xl'
          : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-4'
      "
    >
      <section
        v-for="p in visibleLanes"
        :key="p"
        class="flex min-w-0 flex-col rounded-xl border border-line bg-surface"
      >
        <div class="border-b border-line px-3.5 pb-3.5 pt-3.5 sm:px-4 sm:pt-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="font-mono text-xs font-semibold" :style="{ color: PRIORITIES[p].color }">
                P{{ p }} · {{ PRIORITIES[p].subtitle }}
              </p>
              <h3 class="mt-0.5 font-display text-[15px] font-semibold text-ink">
                {{ PRIORITIES[p].name }}
              </h3>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-surface-hover hover:text-emerald-soft"
                :title="`Hoàn thành cả tầng P${p}`"
                :aria-label="`Hoàn thành cả tầng P${p}`"
                @click="bulkToggleLane(p, true)"
              >
                <CheckCheck class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink"
                :title="`Đặt lại cả tầng P${p}`"
                :aria-label="`Đặt lại cả tầng P${p}`"
                @click="bulkToggleLane(p, false)"
              >
                <RotateCcw class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div class="mt-3 flex items-center gap-3">
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-elevated">
              <div
                class="h-full rounded-full transition-all duration-500 ease-out"
                :style="{
                  width: `${laneAllTasks(p).length ? (laneDoneCount(p) / laneAllTasks(p).length) * 100 : 0}%`,
                  backgroundColor: PRIORITIES[p].color,
                }"
              />
            </div>
            <span class="font-mono text-xs text-ink-muted tabular-nums">
              {{ laneDoneCount(p) }}/{{ laneAllTasks(p).length }}
            </span>
          </div>
        </div>

        <ul class="divide-y divide-line/60 px-2 py-1">
          <li
            v-for="task in laneVisibleTasks(p)"
            :key="task.id"
            :draggable="canDrag"
            class="group flex items-start gap-2 rounded-lg px-2 py-3 transition-colors"
            :class="[
              highlightedTaskId === task.id
                ? 'bg-emerald-accent/15'
                : 'hover:bg-surface-hover/60',
              dragOverId === task.id ? 'border-t-2 border-emerald-accent' : '',
            ]"
            @dragstart="onDragStart($event, task)"
            @dragover="onDragOver($event, task)"
            @drop="onDrop($event, task)"
            @dragend="onDragEnd"
          >
            <span
              class="mt-1 hidden shrink-0 text-ink-faint/40 transition-colors sm:inline-flex"
              :class="canDrag ? 'cursor-grab group-hover:text-ink-muted' : 'cursor-default opacity-25'"
              :title="canDrag ? 'Kéo để đổi vị trí' : 'Chọn «Thứ tự của bạn» để kéo thả'"
            >
              <GripVertical class="h-3.5 w-3.5" />
            </span>

            <input
              type="checkbox"
              class="wr-check mt-0.5"
              :style="{ '--check-accent': PRIORITIES[p].color }"
              :checked="task.status === 'done'"
              :aria-label="`Hoàn thành: ${task.title}`"
              @change="toggleTaskDone(task.id)"
            />

            <div class="min-w-0 flex-1">
              <button
                type="button"
                class="block w-full text-left text-[13.5px] font-medium leading-snug transition-colors"
                :class="
                  task.status === 'done'
                    ? 'text-ink-faint line-through decoration-ink-faint/60'
                    : 'text-ink hover:text-cyan-soft'
                "
                @click="openTaskDrawer(task.id, p)"
              >
                {{ task.title }}
              </button>

              <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-faint">
                <span
                  class="font-mono font-semibold tabular-nums"
                  :class="scoreToneClass(computePriorityScore(task))"
                >
                  {{ computePriorityScore(task) }}/25
                </span>
                <span class="font-mono tabular-nums">
                  (T{{ task.impact }}·K{{ task.urgency }})
                </span>
                <span aria-hidden="true">·</span>
                <span>{{ TASK_CATEGORIES[task.category].label }}</span>
                <template v-if="task.status === 'doing'">
                  <span aria-hidden="true">·</span>
                  <span :style="{ color: TASK_STATUS_META.doing.color }">
                    {{ TASK_STATUS_META.doing.label }}
                  </span>
                </template>
                <template v-if="task.dueDate && task.status !== 'done'">
                  <span aria-hidden="true">·</span>
                  <span
                    class="font-mono tabular-nums"
                    :class="
                      isTaskOverdue(task)
                        ? 'text-coral-soft'
                        : isTaskDueSoon(task)
                          ? 'text-amber-soft'
                          : ''
                    "
                  >
                    {{ dueLabel(task) }}
                  </span>
                </template>
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-surface-elevated hover:text-cyan-soft"
                title="Sửa & chấm điểm"
                aria-label="Sửa và chấm điểm"
                @click="openTaskDrawer(task.id, p)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-coral-accent/15 hover:text-coral-soft"
                title="Xoá công việc"
                aria-label="Xoá công việc"
                @click="removeTask(task.id)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </li>

          <li
            v-if="!laneVisibleTasks(p).length"
            class="px-3 py-8 text-center text-xs text-ink-faint"
          >
            {{
              laneAllTasks(p).length
                ? 'Không có việc khớp bộ lọc hiện tại.'
                : 'Chưa có công việc trong tầng này.'
            }}
          </li>
        </ul>

        <div class="mt-auto border-t border-line p-2.5">
          <button
            type="button"
            class="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong py-2 text-xs font-medium text-ink-muted transition-colors hover:border-cyan-accent hover:bg-cyan-accent/5 hover:text-cyan-soft"
            @click="openTaskDrawer(null, p)"
          >
            <Plus class="h-3.5 w-3.5" />
            <span>Thêm việc P{{ p }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
