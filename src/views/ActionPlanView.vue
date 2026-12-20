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
} from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import { IMPACT_META, PRIORITIES, weekSortKey } from '../constants';
import type { Priority, PriorityFilter, StatusFilter, TaskItem } from '../types';

const {
  state,
  highlightedTaskId,
  toggleTask,
  openTaskDrawer,
  removeTask,
  bulkToggleLane,
  reorderTaskInLane,
} = useWarRoom();

const searchQuery = ref('');
const searchInputRef = ref<HTMLInputElement | null>(null);
const dragId = ref<string | null>(null);
const dragOverId = ref<string | null>(null);

const canDrag = computed(
  () => state.view.sort === 'manual' && !searchQuery.value.trim() && state.view.status === 'all',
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
  { value: 'open', label: 'Chưa xong' },
  { value: 'done', label: 'Đã xong' },
];

const visibleLanes = computed<Priority[]>(() => {
  if (state.view.p === 'all') return [1, 2, 3, 4];
  return [Number(state.view.p) as Priority];
});

function laneAllTasks(p: Priority): TaskItem[] {
  return state.tasks.filter((t) => t.p === p);
}

function laneDoneCount(p: Priority): number {
  return state.tasks.filter((t) => t.p === p && t.done).length;
}

function laneVisibleTasks(p: Priority): TaskItem[] {
  let arr = state.tasks.filter((t) => t.p === p);
  if (state.view.status === 'open') arr = arr.filter((t) => !t.done);
  if (state.view.status === 'done') arr = arr.filter((t) => t.done);
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    arr = arr.filter((t) =>
      `${t.title} ${t.note} ${t.week}`.toLowerCase().includes(q),
    );
  }
  const sort = state.view.sort;
  if (sort === 'impact') {
    arr = arr.slice().sort((a, b) => IMPACT_META[b.impact].weight - IMPACT_META[a.impact].weight);
  } else if (sort === 'week') {
    arr = arr.slice().sort((a, b) => weekSortKey(a.week) - weekSortKey(b.week));
  } else if (sort === 'open') {
    arr = arr
      .slice()
      .sort(
        (a, b) =>
          Number(a.done) - Number(b.done) ||
          IMPACT_META[b.impact].weight - IMPACT_META[a.impact].weight,
      );
  }
  return arr;
}

function applyPreset(preset: 'now' | 'done' | 'reset') {
  if (preset === 'now') {
    state.view.p = 'all';
    state.view.status = 'open';
    state.view.sort = 'impact';
  } else if (preset === 'done') {
    state.view.p = 'all';
    state.view.status = 'done';
    state.view.sort = 'manual';
  } else {
    state.view.p = 'all';
    state.view.status = 'all';
    state.view.sort = 'manual';
    searchQuery.value = '';
  }
}

function impactClass(impact: TaskItem['impact']): string {
  if (impact === 'cao') return 'text-amber-soft';
  if (impact === 'vua') return 'text-cyan-accent';
  return 'text-ink-faint';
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
    <!-- Filter & control toolbar -->
    <div class="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div class="flex flex-wrap items-center gap-3">
        <!-- Search -->
        <div class="relative min-w-[220px] flex-1 sm:max-w-xs">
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

        <!-- Priority segmented filter -->
        <div class="flex items-center gap-0.5 rounded-lg border border-line bg-canvas-alt p-1">
          <button
            v-for="tab in priorityTabs"
            :key="tab.value"
            type="button"
            class="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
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

        <!-- Status segmented filter -->
        <div class="flex items-center gap-0.5 rounded-lg border border-line bg-canvas-alt p-1">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            class="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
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

        <select
          v-model="state.view.sort"
          aria-label="Sắp xếp công việc"
          class="rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink focus:border-cyan-accent focus:outline-none"
        >
          <option value="manual">Thứ tự của bạn</option>
          <option value="impact">Tác động cao trước</option>
          <option value="week">Theo tuần / tháng</option>
          <option value="open">Chưa xong trước</option>
        </select>
      </div>

      <!-- Quick view presets -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-amber-accent/60 hover:text-amber-soft"
            @click="applyPreset('now')"
          >
            Cần làm ngay
          </button>
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-emerald-accent/60 hover:text-emerald-soft"
            @click="applyPreset('done')"
          >
            Đã hoàn thành
          </button>
          <button
            type="button"
            class="whitespace-nowrap rounded-md border border-line bg-canvas-alt px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            @click="applyPreset('reset')"
          >
            Xoá bộ lọc
          </button>
        </div>
        <span class="text-xs text-ink-faint">
          {{ canDrag ? 'Kéo thả trong cùng nhóm để sắp xếp thứ tự' : 'Chuyển về «Thứ tự của bạn» và xoá bộ lọc để kéo thả' }}
        </span>
      </div>
    </div>

    <!-- Lanes grid -->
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
        class="flex flex-col rounded-xl border border-line bg-surface"
      >
        <!-- Lane header -->
        <div class="border-b border-line px-4 pb-3.5 pt-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="font-mono text-xs font-semibold" :style="{ color: PRIORITIES[p].color }">
                P{{ p }} · {{ PRIORITIES[p].time }}
              </p>
              <h3 class="mt-0.5 font-display text-[15px] font-semibold text-ink">
                {{ PRIORITIES[p].name }}
              </h3>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-surface-hover hover:text-emerald-soft"
                :title="`Đánh dấu hoàn thành cả nhóm P${p}`"
                :aria-label="`Đánh dấu hoàn thành cả nhóm P${p}`"
                @click="bulkToggleLane(p, true)"
              >
                <CheckCheck class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink"
                :title="`Bỏ đánh dấu cả nhóm P${p}`"
                :aria-label="`Bỏ đánh dấu cả nhóm P${p}`"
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

        <!-- Task list -->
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
              class="mt-1 shrink-0 text-ink-faint/40 transition-colors"
              :class="canDrag ? 'cursor-grab group-hover:text-ink-muted' : 'cursor-default opacity-25'"
              :title="canDrag ? 'Kéo để đổi vị trí' : 'Bật «Thứ tự của bạn» để kéo thả'"
            >
              <GripVertical class="h-3.5 w-3.5" />
            </span>

            <input
              type="checkbox"
              class="wr-check mt-0.5"
              :style="{ '--check-accent': PRIORITIES[p].color }"
              :checked="task.done"
              :aria-label="`Hoàn thành: ${task.title}`"
              @change="toggleTask(task.id)"
            />

            <div class="min-w-0 flex-1">
              <button
                type="button"
                class="block w-full text-left text-[13.5px] font-medium leading-snug transition-colors"
                :class="
                  task.done
                    ? 'text-ink-faint line-through decoration-ink-faint/60'
                    : 'text-ink hover:text-cyan-soft'
                "
                @click="openTaskDrawer(task.id, p)"
              >
                {{ task.title }}
              </button>
              <p class="mt-1 flex items-center gap-2 text-xs text-ink-faint">
                <span class="font-mono">{{ task.week }}</span>
                <span aria-hidden="true">·</span>
                <span :class="impactClass(task.impact)">Tác động {{ IMPACT_META[task.impact].label.toLowerCase() }}</span>
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-surface-elevated hover:text-cyan-soft"
                title="Sửa chi tiết"
                aria-label="Sửa chi tiết"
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
                : 'Chưa có công việc trong nhóm này.'
            }}
          </li>
        </ul>

        <!-- Lane add trigger -->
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
