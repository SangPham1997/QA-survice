<script setup lang="ts">
import { computed, reactive } from 'vue';
import { Pencil, Plus, RotateCcw, Target, Trash2 } from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import { TASK_CATEGORIES, formatDateVN } from '../constants';
import type { GoalItem } from '../types';

const {
  state,
  goalStats,
  openGoalDrawer,
  addMilestone,
  toggleMilestone,
  removeMilestone,
  toggleReviewItem,
  resetWeeklyReview,
} = usePriorityRoom();

const milestoneDrafts = reactive<Record<string, string>>({});

const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function progressOf(goal: GoalItem): { done: number; total: number; pct: number } {
  const total = goal.milestones.length;
  const done = goal.milestones.filter((m) => m.done).length;
  return { done, total, pct: total ? (done / total) * 100 : 0 };
}

function dashOffset(goal: GoalItem): number {
  return RING_CIRCUMFERENCE * (1 - progressOf(goal).pct / 100);
}

function handleAddMilestone(goalId: string) {
  const text = (milestoneDrafts[goalId] || '').trim();
  if (!text) return;
  addMilestone(goalId, text);
  milestoneDrafts[goalId] = '';
}

const reviewDoneCount = computed(
  () => state.weeklyReview.filter((r) => r.done).length,
);
</script>

<template>
  <div class="space-y-6">
    <!-- Goals summary header -->
    <div class="flex flex-wrap items-center justify-between gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
      <div class="flex items-center gap-3">
        <Target class="h-5 w-5 text-emerald-accent" />
        <div>
          <p class="font-display text-sm font-semibold text-ink">
            Tiến độ mục tiêu chu kỳ
          </p>
          <p class="text-xs text-ink-muted tabular-nums">
            {{ goalStats.doneMilestones }}/{{ goalStats.totalMilestones }} cột mốc hoàn thành
            · {{ state.goals.length }} mục tiêu đang theo dõi
          </p>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="font-mono text-2xl font-bold text-emerald-soft tabular-nums">
          {{ Math.round(goalStats.pct) }}%
        </span>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-cyan-accent hover:text-cyan-soft"
          @click="openGoalDrawer(null)"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>Thêm mục tiêu</span>
        </button>
      </div>
    </div>

    <!-- Goals Grid -->
    <div v-if="state.goals.length" class="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5 xl:grid-cols-3">
      <section
        v-for="goal in state.goals"
        :key="goal.id"
        class="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 sm:p-6"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <p class="text-xs text-ink-faint">
              <span class="font-medium" :style="{ color: TASK_CATEGORIES[goal.category].color }">
                {{ TASK_CATEGORIES[goal.category].label }}
              </span>
              <template v-if="goal.targetDate">
                <span aria-hidden="true"> · </span>
                <span class="font-mono tabular-nums">Hạn {{ formatDateVN(goal.targetDate) }}</span>
              </template>
            </p>
            <h3 class="mt-1 font-display text-base font-semibold leading-snug text-ink">
              {{ goal.title }}
            </h3>
          </div>

          <button
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-hover hover:text-cyan-soft"
            title="Sửa mục tiêu"
            aria-label="Sửa mục tiêu"
            @click="openGoalDrawer(goal.id)"
          >
            <Pencil class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="my-4 flex items-center gap-4 border-y border-line py-4">
          <div class="relative h-[58px] w-[58px] shrink-0">
            <svg width="58" height="58" viewBox="0 0 58 58" class="-rotate-90">
              <circle
                cx="29"
                cy="29"
                :r="RING_RADIUS"
                fill="none"
                stroke="#1B2740"
                stroke-width="5.5"
              />
              <circle
                cx="29"
                cy="29"
                :r="RING_RADIUS"
                fill="none"
                :stroke="goal.color"
                stroke-width="5.5"
                stroke-linecap="round"
                :stroke-dasharray="RING_CIRCUMFERENCE.toFixed(1)"
                :stroke-dashoffset="dashOffset(goal).toFixed(1)"
                class="transition-all duration-500 ease-out"
              />
            </svg>
            <span class="absolute inset-0 grid place-items-center font-mono text-xs font-bold text-ink tabular-nums">
              {{ Math.round(progressOf(goal).pct) }}%
            </span>
          </div>

          <div class="min-w-0">
            <p class="font-mono text-sm font-semibold text-ink tabular-nums">
              {{ progressOf(goal).done }}/{{ progressOf(goal).total }} cột mốc
            </p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{
                progressOf(goal).total === 0
                  ? 'Thêm cột mốc đầu tiên bên dưới'
                  : progressOf(goal).done === progressOf(goal).total
                    ? 'Đã hoàn thành toàn bộ mục tiêu'
                    : `Còn ${progressOf(goal).total - progressOf(goal).done} bước cần đạt`
              }}
            </p>
          </div>
        </div>

        <!-- Milestones -->
        <ul class="flex-1 space-y-1">
          <li
            v-for="ms in goal.milestones"
            :key="ms.id"
            class="group flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover/60"
          >
            <label
              class="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-[13px] leading-snug"
              :class="ms.done ? 'text-ink-faint line-through' : 'text-ink'"
            >
              <input
                type="checkbox"
                class="wr-check mt-0.5"
                :style="{ '--check-accent': goal.color }"
                :checked="ms.done"
                @change="toggleMilestone(goal.id, ms.id)"
              />
              <span>{{ ms.text }}</span>
            </label>
            <button
              type="button"
              class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-faint opacity-100 transition-opacity hover:bg-coral-accent/15 hover:text-coral-soft sm:opacity-0 sm:group-hover:opacity-100"
              title="Xoá cột mốc"
              aria-label="Xoá cột mốc"
              @click="removeMilestone(goal.id, ms.id)"
            >
              <Trash2 class="h-3 w-3" />
            </button>
          </li>
        </ul>

        <!-- Quick add milestone -->
        <form
          class="mt-4 flex gap-2 border-t border-line pt-3.5"
          @submit.prevent="handleAddMilestone(goal.id)"
        >
          <input
            v-model="milestoneDrafts[goal.id]"
            type="text"
            placeholder="Thêm cột mốc mới…"
            class="min-w-0 flex-1 rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
          <button
            type="submit"
            class="inline-flex shrink-0 items-center justify-center rounded-lg border border-line bg-canvas-alt px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-cyan-accent hover:text-cyan-soft"
            aria-label="Thêm cột mốc"
          >
            <Plus class="h-3.5 w-3.5" />
          </button>
        </form>
      </section>
    </div>

    <div
      v-else
      class="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong px-6 py-12 text-center"
    >
      <Target class="mb-3 h-7 w-7 text-ink-faint" />
      <p class="text-sm font-medium text-ink">Chưa có mục tiêu nào</p>
      <button
        type="button"
        class="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-accent px-4 py-2 text-xs font-semibold text-[#06121F] hover:bg-emerald-soft"
        @click="openGoalDrawer(null)"
      >
        <Plus class="h-3.5 w-3.5" />
        <span>Tạo mục tiêu đầu tiên</span>
      </button>
    </div>

    <!-- Weekly Review Checklist -->
    <section class="rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-display text-base font-semibold text-ink">
            Rà soát định kỳ hằng tuần
          </h3>
          <p class="mt-0.5 text-xs text-ink-muted">
            15 phút cuối tuần giúp bảng ưu tiên luôn gọn và sát thực tế.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <span class="font-mono text-xs text-cyan-soft tabular-nums">
            {{ reviewDoneCount }}/{{ state.weeklyReview.length }}
          </span>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            @click="resetWeeklyReview"
          >
            <RotateCcw class="h-3.5 w-3.5" />
            <span>Đặt lại tuần mới</span>
          </button>
        </div>
      </div>

      <ul class="mt-4 grid grid-cols-1 gap-1.5 md:grid-cols-2">
        <li v-for="item in state.weeklyReview" :key="item.id">
          <label
            class="flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-sm leading-snug transition-colors hover:bg-surface-hover/60"
            :class="item.done ? 'text-ink-faint line-through' : 'text-ink'"
          >
            <input
              type="checkbox"
              class="wr-check mt-0.5"
              :checked="item.done"
              @change="toggleReviewItem(item.id)"
            />
            <span>{{ item.text }}</span>
          </label>
        </li>
      </ul>
    </section>
  </div>
</template>
