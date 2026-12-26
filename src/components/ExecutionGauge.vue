<script setup lang="ts">
import { computed } from 'vue';
import type { ExecutionBand, ExecutionBreakdown } from '../types';

const props = defineProps<{
  score: number;
  band: ExecutionBand;
  parts: ExecutionBreakdown;
}>();

const needleAngle = computed(() => props.score * 1.8 - 90);

const ticks = Array.from({ length: 11 }, (_, i) => {
  const th = Math.PI * (1 - i / 10);
  const c = Math.cos(th);
  const s = Math.sin(th);
  const cx = 110;
  const cy = 112;
  const r = 86;
  const major = i % 5 === 0;
  return {
    i,
    major,
    x1: cx + c * (r + 6),
    y1: cy - s * (r + 6),
    x2: cx + c * (r + (major ? 14 : 10)),
    y2: cy - s * (r + (major ? 14 : 10)),
    tx: cx + c * (r + 25),
    ty: cy - s * (r + 25) + 3,
    label: i * 10,
  };
});

const breakdownItems = computed(() => [
  { label: 'Ưu tiên P1–P2', color: '#FF5468', value: props.parts.priority, max: 40 },
  { label: 'Mục tiêu chu kỳ', color: '#2CE08D', value: props.parts.goals, max: 25 },
  { label: 'Đúng hạn', color: '#38CFFB', value: props.parts.onTime, max: 20 },
  { label: 'Nhật ký kết quả', color: '#FFB224', value: props.parts.logs, max: 15 },
]);
</script>

<template>
  <div class="flex h-full flex-col justify-between rounded-xl border border-line bg-surface p-4 sm:p-6">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 class="font-display text-sm font-semibold text-ink">Chỉ số tập trung & thực thi</h3>
      <span class="whitespace-nowrap font-mono text-xs text-ink-faint tabular-nums">Thang 0–100</span>
    </div>

    <div class="my-4 flex flex-col items-center">
      <svg
        viewBox="0 0 220 134"
        class="h-auto w-full max-w-[260px]"
        role="img"
        :aria-label="`Chỉ số thực thi ${score} trên 100 — mức ${band.label}`"
      >
        <defs>
          <linearGradient id="exec-arc-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#FF5468" />
            <stop offset="40%" stop-color="#FFB224" />
            <stop offset="72%" stop-color="#38CFFB" />
            <stop offset="100%" stop-color="#2CE08D" />
          </linearGradient>
        </defs>
        <path
          d="M 24 112 A 86 86 0 0 1 196 112"
          fill="none"
          stroke="#1B2740"
          stroke-width="12"
          stroke-linecap="round"
        />
        <path
          d="M 24 112 A 86 86 0 0 1 196 112"
          fill="none"
          stroke="url(#exec-arc-grad)"
          stroke-width="12"
          stroke-linecap="round"
          opacity="0.92"
        />
        <g v-for="t in ticks" :key="t.i">
          <line
            :x1="t.x1"
            :y1="t.y1"
            :x2="t.x2"
            :y2="t.y2"
            stroke="#33466B"
            :stroke-width="t.major ? 2 : 1"
          />
          <text
            v-if="t.major"
            :x="t.tx"
            :y="t.ty"
            text-anchor="middle"
            font-family="JetBrains Mono, monospace"
            font-size="9"
            fill="#6B7A99"
          >
            {{ t.label }}
          </text>
        </g>
        <g
          :style="{
            transform: `rotate(${needleAngle}deg)`,
            transformOrigin: '110px 112px',
            transition: 'transform 650ms cubic-bezier(0.16, 1, 0.3, 1)',
          }"
        >
          <polygon points="110,40 106,112 114,112" fill="#E9EEF8" />
          <polygon points="110,40 108,112 110,112" fill="#8FE7FF" />
        </g>
        <circle cx="110" cy="112" r="8" fill="#131E35" stroke="#33466B" stroke-width="2" />
        <circle cx="110" cy="112" r="3.5" :fill="band.color" />
      </svg>

      <div class="mt-1 flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
        <span class="font-mono text-4xl font-bold leading-none text-ink tabular-nums sm:text-5xl">
          {{ score }}
        </span>
        <span class="font-mono text-sm text-ink-faint">/100</span>
        <span class="font-mono text-xs font-semibold" :style="{ color: band.color }">
          {{ band.label }}
        </span>
      </div>
    </div>

    <div class="space-y-4">
      <div class="grid grid-cols-1 gap-x-5 gap-y-2.5 border-t border-line pt-4 min-[420px]:grid-cols-2">
        <div
          v-for="item in breakdownItems"
          :key="item.label"
          class="flex min-w-0 items-center justify-between gap-2 text-xs"
        >
          <span class="flex min-w-0 items-center gap-2 text-ink-muted">
            <span
              class="h-1.5 w-1.5 shrink-0 rounded-full"
              :style="{ backgroundColor: item.color }"
              aria-hidden="true"
            />
            <span class="truncate">{{ item.label }}</span>
          </span>
          <span class="shrink-0 font-mono font-medium text-ink tabular-nums">
            {{ item.value }}<span class="text-ink-faint">/{{ item.max }}</span>
          </span>
        </div>
      </div>

      <p class="border-t border-dashed border-line pt-3 text-xs leading-relaxed text-ink-muted">
        {{ band.hint }}
      </p>
    </div>
  </div>
</template>
