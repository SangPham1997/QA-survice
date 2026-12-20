<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { ArrowUpRight, Calendar, Check, Target } from 'lucide-vue-next';
import RiskGauge from '../components/RiskGauge.vue';
import { useWarRoom } from '../composables/useWarRoom';
import { clamp, formatDateVN, formatOneDecimal } from '../constants';

const {
  state,
  riskParts,
  riskScore,
  riskBand,
  clampedDay,
  dayLabel,
  weekLabel,
  phaseInfo,
  reviewDaysLeft,
  nextTask,
  taskStats,
  proofHoursTotal,
  fundMonths,
  saveDirection,
  jumpToTask,
  activeTab,
} = useWarRoom();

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

function handleNextTaskClick() {
  if (nextTask.value) {
    jumpToTask(nextTask.value.id);
  } else {
    activeTab.value = 'plan';
  }
}

const phaseToneClass = computed(() => {
  if (phaseInfo.value.tone === 'hot') return 'text-coral-soft';
  if (phaseInfo.value.tone === 'warn') return 'text-amber-soft';
  if (phaseInfo.value.tone === 'ok') return 'text-emerald-soft';
  return 'text-cyan-soft';
});

const reviewText = computed(() => {
  const diff = reviewDaysLeft.value;
  if (diff < 0) return `Review quá hạn ${-diff} ngày — hãy đặt lại lịch sớm.`;
  if (diff === 0) return 'Review diễn ra hôm nay — xem lại nhật ký giá trị trước buổi họp.';
  return `Review kế tiếp ${formatDateVN(state.nextReview)} · còn ${diff} ngày`;
});

const kpis = computed(() => [
  {
    label: 'Việc hoàn thành',
    value: `${taskStats.value.done}`,
    suffix: `/${taskStats.value.total}`,
    sub: `Còn ${taskStats.value.open} việc · ưu tiên P1 trước`,
    pct: taskStats.value.pct,
    color: '#FFB224',
    tab: 'plan' as const,
  },
  {
    label: 'Bằng chứng giá trị',
    value: `${state.proofs.length}`,
    suffix: ' mục',
    sub: 'Mục tiêu tối thiểu 12 mục trong 90 ngày',
    pct: clamp((state.proofs.length / 12) * 100, 0, 100),
    color: '#2CE08D',
    tab: 'log' as const,
  },
  {
    label: 'Thời gian giải phóng',
    value: formatOneDecimal(proofHoursTotal.value),
    suffix: 'h/tuần',
    sub: 'Từ automation và AI có kiểm chứng',
    pct: clamp((proofHoursTotal.value / 10) * 100, 0, 100),
    color: '#38CFFB',
    tab: 'log' as const,
  },
  {
    label: 'Quỹ đệm',
    value: formatOneDecimal(fundMonths.value),
    suffix: ' tháng',
    sub:
      fundMonths.value >= 6
        ? 'Đạt mức lý tưởng 6 tháng'
        : fundMonths.value >= 3
          ? 'Đã qua mốc tối thiểu 3 tháng'
          : 'Dưới mốc tối thiểu 3 tháng',
    pct: clamp((fundMonths.value / 6) * 100, 0, 100),
    color: '#B78CFF',
    tab: 'exit' as const,
  },
]);
</script>

<template>
  <div class="space-y-6">
    <!-- Hero timeline strip -->
    <div class="space-y-4">
      <div class="max-w-3xl space-y-2">
        <p class="font-mono text-xs text-cyan-accent">
          Sang Pham · Junior QA → Quality Engineer
        </p>
        <h2
          class="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl"
          style="text-wrap: balance"
        >
          90 ngày để trở thành người
          <span class="text-emerald-accent">khó thay thế</span>.
        </h2>
        <p class="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-[15px]">
          Team 4 → 2. Senior đã rời đi. Mỗi công việc hoàn thành, bằng chứng giá trị được ghi
          nhận, kỹ năng mới và quỹ đệm đều hạ trực tiếp chỉ số rủi ro theo thời gian thực.
        </p>
      </div>

      <div class="flex flex-col gap-4 rounded-xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <label class="flex items-center gap-2 text-ink-muted">
            <span>Bắt đầu</span>
            <input
              v-model="form.startDate"
              type="date"
              class="rounded-md border border-line bg-canvas-alt px-2.5 py-1.5 font-mono text-xs text-ink focus:border-cyan-accent focus:outline-none"
              @change="handleSave"
            />
          </label>
          <span class="font-mono text-ink tabular-nums">{{ weekLabel }}</span>
          <span class="text-ink-faint" aria-hidden="true">·</span>
          <span class="font-medium" :class="phaseToneClass">{{ phaseInfo.label }}</span>
        </div>

        <div class="flex items-center gap-3 sm:w-[280px]">
          <div class="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-elevated">
            <div
              class="h-full rounded-full bg-emerald-accent transition-all duration-500 ease-out"
              :style="{ width: `${(clampedDay / 90) * 100}%` }"
            />
            <span
              class="absolute inset-y-0 left-[31%] w-px bg-ink/25"
              title="Hết GĐ 1 (Ngày 28)"
            />
            <span
              class="absolute inset-y-0 left-[66%] w-px bg-ink/25"
              title="Hết GĐ 2 (Ngày 60)"
            />
          </div>
          <span class="whitespace-nowrap font-mono text-xs text-ink-muted tabular-nums">
            {{ dayLabel }}
          </span>
        </div>
      </div>
    </div>

    <!-- Main 2-column split -->
    <div class="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
      <!-- Direction panel -->
      <section class="flex flex-col rounded-xl border border-line bg-surface p-6 xl:col-span-7">
        <div class="mb-5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <Target class="h-4 w-4 text-emerald-accent" />
            <h3 class="font-display text-sm font-semibold text-ink">Định hướng 90 ngày</h3>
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

        <div class="flex flex-1 flex-col space-y-4">
          <div>
            <label for="dir-north-star" class="mb-1.5 block text-xs font-medium text-ink-muted">
              North Star · tuyên ngôn 90 ngày
            </label>
            <textarea
              id="dir-north-star"
              v-model="form.northStar"
              rows="4"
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
                Review kế tiếp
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

          <div class="mt-auto space-y-3 pt-4">
            <p
              class="flex items-center gap-2 text-xs"
              :class="reviewDaysLeft < 0 ? 'text-amber-soft' : 'text-ink-muted'"
            >
              <Calendar class="h-3.5 w-3.5 shrink-0" />
              <span>{{ reviewText }}</span>
            </p>

            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-lg border border-dashed border-emerald-accent/45 bg-emerald-accent/5 px-4 py-3 text-left text-sm text-emerald-soft transition-colors hover:border-solid hover:bg-emerald-accent/10"
              @click="handleNextTaskClick"
            >
              <span v-if="nextTask" class="min-w-0 truncate">
                <strong class="font-semibold">Nên làm tiếp:</strong>
                {{ nextTask.title }}
                <span class="ml-1.5 font-mono text-xs text-ink-muted">· P{{ nextTask.p }}</span>
              </span>
              <span v-else>
                Tất cả công việc đã hoàn thành — mở Kế hoạch để rà soát hoặc thêm việc mới.
              </span>
              <ArrowUpRight class="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      <!-- Risk gauge panel -->
      <section class="xl:col-span-5">
        <RiskGauge :score="riskScore" :band="riskBand" :parts="riskParts" />
      </section>
    </div>

    <!-- 4-column KPI strip -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <button
        v-for="kpi in kpis"
        :key="kpi.label"
        type="button"
        class="group flex flex-col rounded-xl border border-line bg-surface p-5 text-left transition-colors hover:border-line-strong hover:bg-surface-elevated/70"
        @click="activeTab = kpi.tab"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-ink-muted">{{ kpi.label }}</span>
          <ArrowUpRight class="h-3.5 w-3.5 text-ink-faint transition-colors group-hover:text-ink-muted" />
        </div>
        <p class="mt-2.5 font-mono text-3xl font-bold leading-none text-ink tabular-nums">
          {{ kpi.value }}<span class="text-sm font-medium text-ink-faint">{{ kpi.suffix }}</span>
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
