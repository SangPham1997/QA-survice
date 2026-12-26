<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { ArrowUpRight, Calendar, Check, Compass } from 'lucide-vue-next';
import ExecutionGauge from '../components/ExecutionGauge.vue';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import {
  PRIORITIES,
  TASK_CATEGORIES,
  clamp,
  computePriorityScore,
  formatDateVN,
  formatOneDecimal,
  formatShortDate,
  isTaskOverdue,
} from '../constants';

const {
  state,
  executionParts,
  executionScore,
  executionBand,
  clampedDay,
  dayLabel,
  weekLabel,
  phaseInfo,
  reviewDaysLeft,
  topThreeTasks,
  taskStats,
  overdueCount,
  logHoursTotal,
  goalStats,
  saveDirection,
  jumpToTask,
  toggleTaskDone,
  activeTab,
} = usePriorityRoom();

const form = reactive({
  startDate: state.startDate,
  northStar: state.northStar,
  weeklyFocus: state.weeklyFocus,
  nextReview: state.nextReview,
});

watch(
  () => [state.startDate, state.northStar, state.weeklyFocus, state.nextReview],
  ([startDate, northStar, weeklyFocus, nextReview]) => {
    form.startDate = startDate;
    form.northStar = northStar;
    form.weeklyFocus = weeklyFocus;
    form.nextReview = nextReview;
  },
);

const isDirty = computed(
  () =>
    form.startDate !== state.startDate ||
    form.northStar !== state.northStar ||
    form.weeklyFocus !== state.weeklyFocus ||
    form.nextReview !== state.nextReview,
);

function handleSave() {
  saveDirection({ ...form });
}

const phaseToneClass = computed(() => {
  if (phaseInfo.value.tone === 'warn') return 'text-amber-soft';
  if (phaseInfo.value.tone === 'ok') return 'text-emerald-soft';
  return 'text-cyan-soft';
});

const reviewText = computed(() => {
  const diff = reviewDaysLeft.value;
  if (diff < 0) return `Rà soát quá hạn ${-diff} ngày — nên dành 15 phút cập nhật lại ưu tiên.`;
  if (diff === 0) return 'Lịch rà soát tuần hôm nay — kiểm tra lại P1–P2 và Nhật ký.';
  return `Rà soát kế tiếp ${formatDateVN(state.nextReview)} · còn ${diff} ngày`;
});

const kpis = computed(() => [
  {
    label: 'Việc P1 đang mở',
    value: `${taskStats.value.openP1}`,
    suffix: overdueCount.value > 0 ? ` · ${overdueCount.value} quá hạn` : ' việc',
    sub:
      overdueCount.value > 0
        ? 'Cần giải quyết hoặc điều chỉnh lại hạn chót'
        : 'Khẩn cấp & tác động cao nhất',
    pct: clamp((taskStats.value.openP1 / 6) * 100, 0, 100),
    color: '#FF5468',
    tab: 'priorities' as const,
  },
  {
    label: 'Tỷ lệ hoàn thành',
    value: `${taskStats.value.done}`,
    suffix: `/${taskStats.value.total}`,
    sub: `${taskStats.value.doing} đang làm · ${taskStats.value.open} còn lại`,
    pct: taskStats.value.pct,
    color: '#2CE08D',
    tab: 'priorities' as const,
  },
  {
    label: 'Giờ đầu tư / tiết kiệm',
    value: formatOneDecimal(logHoursTotal.value),
    suffix: 'h',
    sub: `${state.logs.length} mục đã ghi trong Nhật ký`,
    pct: clamp((logHoursTotal.value / 20) * 100, 0, 100),
    color: '#FFB224',
    tab: 'log' as const,
  },
  {
    label: 'Tiến độ mục tiêu',
    value: `${Math.round(goalStats.value.pct)}`,
    suffix: '%',
    sub: `${goalStats.value.doneMilestones}/${goalStats.value.totalMilestones} cột mốc của ${goalStats.value.goalsCount} mục tiêu`,
    pct: goalStats.value.pct,
    color: '#38CFFB',
    tab: 'goals' as const,
  },
]);
</script>

<template>
  <div class="space-y-6">
    <!-- Hero + cycle bar -->
    <div class="space-y-4">
      <div class="max-w-3xl space-y-2">
        <p class="font-mono text-xs text-cyan-accent">
          Chu kỳ 90 ngày · Xếp hạng theo Tác động × Khẩn cấp
        </p>
        <h2
          class="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl lg:text-4xl"
          style="text-wrap: balance"
        >
          Tập trung vào đúng việc tạo ra
          <span class="text-emerald-accent">tác động lớn nhất</span>.
        </h2>
        <p class="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-[15px]">
          Chấm điểm từng đầu việc theo Tác động (1–5) và Độ khẩn cấp (1–5) để tách bạch việc
          làm ngay, việc cần lên lịch sâu và phần có thể hoãn lại.
        </p>
      </div>

      <div class="flex flex-col gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5 sm:px-5 sm:py-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:gap-x-5">
          <label class="flex items-center gap-2 text-ink-muted">
            <span class="whitespace-nowrap">Bắt đầu</span>
            <input
              v-model="form.startDate"
              type="date"
              class="min-w-0 rounded-md border border-line bg-canvas-alt px-2.5 py-1.5 font-mono text-xs text-ink focus:border-cyan-accent focus:outline-none"
              @change="handleSave"
            />
          </label>
          <span class="font-mono text-ink tabular-nums">{{ weekLabel }}</span>
          <span class="text-ink-faint" aria-hidden="true">·</span>
          <span class="font-medium" :class="phaseToneClass">{{ phaseInfo.label }}</span>
        </div>

        <div class="flex items-center gap-3 lg:w-[280px]">
          <div class="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-elevated">
            <div
              class="h-full rounded-full bg-emerald-accent transition-all duration-500 ease-out"
              :style="{ width: `${(clampedDay / 90) * 100}%` }"
            />
            <span class="absolute inset-y-0 left-[33%] w-px bg-ink/25" title="Hết GĐ 1 (Ngày 30)" />
            <span class="absolute inset-y-0 left-[66%] w-px bg-ink/25" title="Hết GĐ 2 (Ngày 60)" />
          </div>
          <span class="whitespace-nowrap font-mono text-xs text-ink-muted tabular-nums">
            {{ dayLabel }}
          </span>
        </div>
      </div>
    </div>

    <!-- Main 2-column split -->
    <div class="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
      <!-- Direction + Top 3 -->
      <section class="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 sm:p-6 xl:col-span-7">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2.5 sm:mb-5">
          <div class="flex items-center gap-2.5">
            <Compass class="h-4 w-4 text-emerald-accent" />
            <h3 class="font-display text-sm font-semibold text-ink">Định hướng chu kỳ</h3>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors"
            :class="
              isDirty
                ? 'bg-emerald-accent text-[#06121F] hover:bg-emerald-soft'
                : 'border border-line bg-canvas-alt text-ink-muted hover:border-line-strong hover:text-ink'
            "
            @click="handleSave"
          >
            <Check class="h-3.5 w-3.5" />
            <span>{{ isDirty ? 'Lưu thay đổi' : 'Đã lưu' }}</span>
          </button>
        </div>

        <div class="space-y-4">
          <div>
            <label for="dir-north-star" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Nguyên tắc & mục tiêu lớn chu kỳ này
            </label>
            <textarea
              id="dir-north-star"
              v-model="form.northStar"
              rows="2"
              spellcheck="false"
              class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink focus:border-cyan-accent focus:outline-none"
              @blur="isDirty && handleSave()"
            />
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_170px]">
            <div>
              <label for="dir-focus" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Trọng tâm tuần này
              </label>
              <input
                id="dir-focus"
                v-model="form.weeklyFocus"
                type="text"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
                @blur="isDirty && handleSave()"
              />
            </div>
            <div>
              <label for="dir-review" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Rà soát kế tiếp
              </label>
              <input
                id="dir-review"
                v-model="form.nextReview"
                type="date"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 font-mono text-sm text-ink focus:border-cyan-accent focus:outline-none"
                @change="handleSave"
              />
            </div>
          </div>

          <p
            class="flex items-center gap-2 text-xs"
            :class="reviewDaysLeft < 0 ? 'text-amber-soft' : 'text-ink-muted'"
          >
            <Calendar class="h-3.5 w-3.5 shrink-0" />
            <span>{{ reviewText }}</span>
          </p>
        </div>

        <!-- Top 3 priority tasks -->
        <div class="mt-6 border-t border-line pt-5">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <h4 class="font-display text-sm font-semibold text-ink">
              Top 3 việc điểm cao nhất hôm nay
            </h4>
            <button
              type="button"
              class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-cyan-soft hover:text-cyan-accent"
              @click="activeTab = 'priorities'"
            >
              <span>Mở bảng ưu tiên</span>
              <ArrowUpRight class="h-3.5 w-3.5" />
            </button>
          </div>

          <ul v-if="topThreeTasks.length" class="divide-y divide-line/60">
            <li
              v-for="(task, idx) in topThreeTasks"
              :key="task.id"
              class="flex items-center gap-3 py-2.5"
            >
              <span class="w-5 shrink-0 font-mono text-xs font-semibold text-ink-faint tabular-nums">
                0{{ idx + 1 }}
              </span>
              <input
                type="checkbox"
                class="wr-check"
                :style="{ '--check-accent': PRIORITIES[task.p].color }"
                :checked="task.status === 'done'"
                :aria-label="`Hoàn thành: ${task.title}`"
                @change="toggleTaskDone(task.id)"
              />
              <button
                type="button"
                class="min-w-0 flex-1 text-left"
                @click="jumpToTask(task.id)"
              >
                <p class="truncate text-sm font-medium text-ink transition-colors hover:text-cyan-soft">
                  {{ task.title }}
                </p>
                <p class="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                  <span class="font-mono font-medium" :style="{ color: PRIORITIES[task.p].color }">
                    P{{ task.p }}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{{ TASK_CATEGORIES[task.category].label }}</span>
                  <template v-if="task.dueDate">
                    <span aria-hidden="true">·</span>
                    <span
                      class="font-mono tabular-nums"
                      :class="isTaskOverdue(task) ? 'text-coral-soft' : ''"
                    >
                      Hạn {{ formatShortDate(task.dueDate) }}
                    </span>
                  </template>
                </p>
              </button>
              <span class="shrink-0 font-mono text-xs font-semibold text-cyan-soft tabular-nums">
                {{ computePriorityScore(task) }}/25
              </span>
            </li>
          </ul>
          <p v-else class="py-4 text-xs text-ink-faint">
            Tất cả công việc đã hoàn thành — hãy mở bảng Ưu tiên hoặc rà soát lại mục tiêu tuần.
          </p>
        </div>
      </section>

      <!-- Execution gauge -->
      <section class="xl:col-span-5">
        <ExecutionGauge
          :score="executionScore"
          :band="executionBand"
          :parts="executionParts"
        />
      </section>
    </div>

    <!-- 4-column KPI strip -->
    <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      <button
        v-for="kpi in kpis"
        :key="kpi.label"
        type="button"
        class="group flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-surface-elevated/70 sm:p-5"
        @click="activeTab = kpi.tab"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-ink-muted">{{ kpi.label }}</span>
          <ArrowUpRight class="h-3.5 w-3.5 text-ink-faint transition-colors group-hover:text-ink-muted" />
        </div>
        <p class="mt-2.5 font-mono text-3xl font-bold leading-none text-ink tabular-nums">
          {{ kpi.value }}<span class="text-xs font-medium text-ink-faint">{{ kpi.suffix }}</span>
        </p>
        <div class="mt-4 h-1 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            class="h-full rounded-full transition-all duration-500 ease-out"
            :style="{ width: `${kpi.pct}%`, backgroundColor: kpi.color }"
          />
        </div>
        <p class="mt-2.5 text-xs text-ink-faint">{{ kpi.sub }}</p>
      </button>
    </div>
  </div>
</template>
