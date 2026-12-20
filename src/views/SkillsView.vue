<script setup lang="ts">
import { Cpu, Repeat, Zap } from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import { MARKET_METRICS, SKILLS_META, SKILL_LEVELS } from '../constants';
import type { SkillKey } from '../types';

const { state, toggleSkillMilestone } = useWarRoom();

const skillOrder: SkillKey[] = ['playwright', 'cicd', 'ai'];
const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function iconFor(key: SkillKey) {
  if (key === 'playwright') return Zap;
  if (key === 'cicd') return Repeat;
  return Cpu;
}

function levelOf(key: SkillKey): number {
  return state.skills[key].m.filter(Boolean).length;
}

function dashOffset(key: SkillKey): number {
  return RING_CIRCUMFERENCE * (1 - levelOf(key) / 5);
}
</script>

<template>
  <div class="space-y-6">
    <!-- Market metrics row -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div
        v-for="tile in MARKET_METRICS"
        :key="tile.value"
        class="rounded-xl border border-line bg-surface p-5"
      >
        <p class="font-mono text-3xl font-bold leading-none tabular-nums" :style="{ color: tile.color }">
          {{ tile.value }}
        </p>
        <p class="mt-2.5 text-xs leading-relaxed text-ink-muted">
          {{ tile.text }}
        </p>
      </div>
    </div>

    <!-- 3 Skill pillar cards -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <section
        v-for="key in skillOrder"
        :key="key"
        class="flex flex-col rounded-xl border border-line bg-surface p-6"
      >
        <div class="flex items-start gap-3">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
            :style="{
              borderColor: `${SKILLS_META[key].color}44`,
              backgroundColor: `${SKILLS_META[key].color}14`,
              color: SKILLS_META[key].color,
            }"
          >
            <component :is="iconFor(key)" class="h-5 w-5" />
          </div>
          <div>
            <h3 class="font-display text-base font-semibold text-ink">
              {{ SKILLS_META[key].name }}
            </h3>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ SKILLS_META[key].stat }}
            </p>
          </div>
        </div>

        <div class="my-5 flex items-center gap-4 border-y border-line py-4">
          <div class="relative h-[62px] w-[62px] shrink-0">
            <svg width="62" height="62" viewBox="0 0 62 62" class="-rotate-90">
              <circle
                cx="31"
                cy="31"
                :r="RING_RADIUS"
                fill="none"
                stroke="#1B2740"
                stroke-width="6"
              />
              <circle
                cx="31"
                cy="31"
                :r="RING_RADIUS"
                fill="none"
                :stroke="SKILLS_META[key].color"
                stroke-width="6"
                stroke-linecap="round"
                :stroke-dasharray="RING_CIRCUMFERENCE.toFixed(1)"
                :stroke-dashoffset="dashOffset(key).toFixed(1)"
                class="transition-all duration-500 ease-out"
              />
            </svg>
            <span class="absolute inset-0 grid place-items-center font-mono text-sm font-bold text-ink tabular-nums">
              {{ levelOf(key) }}/5
            </span>
          </div>

          <div class="min-w-0">
            <p
              class="font-display text-sm font-semibold"
              :style="{ color: SKILLS_META[key].color }"
            >
              {{ SKILL_LEVELS[levelOf(key)] }}
            </p>
            <p class="mt-0.5 text-xs leading-snug text-ink-faint">
              {{
                levelOf(key) < 5
                  ? `Mốc tiếp: ${SKILLS_META[key].milestones[levelOf(key)]}`
                  : 'Đã thành hệ thống — có thể hướng dẫn lại cho team'
              }}
            </p>
          </div>
        </div>

        <ul class="space-y-1">
          <li v-for="(label, idx) in SKILLS_META[key].milestones" :key="label">
            <label
              class="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 text-[13px] leading-snug transition-colors hover:bg-surface-hover/60"
              :class="state.skills[key].m[idx] ? 'text-ink-faint line-through' : 'text-ink'"
            >
              <input
                type="checkbox"
                class="wr-check mt-0.5"
                :style="{ '--check-accent': SKILLS_META[key].color }"
                :checked="state.skills[key].m[idx]"
                @change="toggleSkillMilestone(key, idx)"
              />
              <span>{{ label }}</span>
            </label>
          </li>
        </ul>
      </section>
    </div>

    <!-- Learning loop callout -->
    <div class="flex items-start gap-3 rounded-xl border border-dashed border-cyan-accent/40 bg-cyan-accent/5 px-5 py-4 text-sm leading-relaxed text-ink-muted">
      <Repeat class="mt-0.5 h-4 w-4 shrink-0 text-cyan-accent" />
      <p>
        <strong class="font-semibold text-ink">Vòng lặp bắt buộc:</strong>
        học đúng thứ thị trường trả tiền → áp dụng ngay vào khối lượng việc đang gấp đôi → ghi
        kết quả vào Nhật ký giá trị → thành bằng chứng được giữ lại hoặc thăng tiến. Mỗi cột mốc
        hoàn thành đều hạ chỉ số rủi ro ở Tổng quan.
      </p>
    </div>
  </div>
</template>
