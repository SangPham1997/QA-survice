<script setup lang="ts">
import { computed, ref } from 'vue';
import { FileText, Plus, Trash2, Users, Wallet } from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import { clamp, formatDateVN, formatOneDecimal, formatVND } from '../constants';

const {
  state,
  fundMonths,
  weeklyTouchesCount,
  toggleCvItem,
  addNetworkTouch,
  removeNetworkTouch,
} = useWarRoom();

const touchInput = ref('');

const cvDoneCount = computed(() => state.cv.filter((c) => c.done).length);

const recentTouches = computed(() =>
  state.touches.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
);

const fundGapText = computed(() => {
  const m = fundMonths.value;
  if (m >= 6) {
    return 'Bạn đã đạt mức lý tưởng 6 tháng — có đủ sự bình tĩnh trong mọi cuộc đàm phán.';
  }
  if (m >= 3) {
    const gap = Math.max(0, 6 * state.fund.monthly - state.fund.saved);
    return `Đã qua mốc tối thiểu 3 tháng. Còn thiếu khoảng ${formatVND(gap)} để chạm mức lý tưởng 6 tháng.`;
  }
  const gap = Math.max(0, 3 * state.fund.monthly - state.fund.saved);
  return `Dưới mốc tối thiểu — cần tích luỹ thêm khoảng ${formatVND(gap)} để đạt 3 tháng chi phí thiết yếu.`;
});

function handleSavedInput(e: Event) {
  const val = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
  state.fund.saved = val;
}

function handleMonthlyInput(e: Event) {
  const val = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
  state.fund.monthly = val;
}

function handleAddTouch() {
  addNetworkTouch(touchInput.value);
  touchInput.value = '';
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
    <!-- Emergency fund calculator -->
    <section class="rounded-xl border border-line bg-surface p-6 xl:col-span-5">
      <div class="flex items-center gap-2.5">
        <Wallet class="h-4 w-4 text-emerald-accent" />
        <h3 class="font-display text-base font-semibold text-ink">Quỹ dự phòng</h3>
      </div>
      <p class="mt-1 text-xs text-ink-muted">
        Tối thiểu 3 tháng chi phí thiết yếu · lý tưởng 6 tháng · để ở tài khoản dễ rút.
      </p>

      <div class="mt-5 flex items-baseline gap-2.5">
        <span class="font-mono text-4xl font-bold leading-none text-emerald-soft tabular-nums">
          {{ formatOneDecimal(fundMonths) }}
        </span>
        <span class="text-sm text-ink-muted">tháng chi phí đang được đệm</span>
      </div>

      <!-- Progress bar with 3 & 6 month markers -->
      <div class="mt-7">
        <div class="relative h-3 w-full rounded-full bg-surface-elevated">
          <div
            class="h-full rounded-full transition-all duration-500 ease-out"
            :style="{
              width: `${clamp((fundMonths / 6) * 100, 0, 100)}%`,
              background: 'linear-gradient(90deg, #FF5468 0%, #FFB224 45%, #2CE08D 100%)',
            }"
          />
          <div class="absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-ink-muted">
            3 tháng
          </div>
          <div class="absolute inset-y-0 left-1/2 w-px bg-ink/50" aria-hidden="true" />
          <div class="absolute -top-5 right-0 font-mono text-[10px] text-ink-muted">
            6 tháng
          </div>
        </div>
        <div class="mt-2 flex items-center justify-between font-mono text-[11px] text-ink-faint tabular-nums">
          <span>0</span>
          <span>Mục tiêu: {{ state.fund.target }} tháng</span>
        </div>
      </div>

      <!-- Target toggle -->
      <div class="mt-4 inline-flex rounded-lg border border-line bg-canvas-alt p-1">
        <button
          type="button"
          class="whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
          :class="
            state.fund.target === 3
              ? 'bg-surface-elevated text-amber-soft'
              : 'text-ink-muted hover:text-ink'
          "
          @click="state.fund.target = 3"
        >
          Tối thiểu · 3 tháng
        </button>
        <button
          type="button"
          class="whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
          :class="
            state.fund.target === 6
              ? 'bg-surface-elevated text-emerald-soft'
              : 'text-ink-muted hover:text-ink'
          "
          @click="state.fund.target = 6"
        >
          Lý tưởng · 6 tháng
        </button>
      </div>

      <!-- Synced inputs + sliders -->
      <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="space-y-2">
          <label for="fund-saved" class="block text-xs font-medium text-ink-muted">
            Đã tích luỹ (₫)
          </label>
          <input
            id="fund-saved"
            type="number"
            min="0"
            step="500000"
            :value="state.fund.saved"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-cyan-accent focus:outline-none"
            @input="handleSavedInput"
          />
          <input
            type="range"
            class="wr-range"
            min="0"
            max="200000000"
            step="1000000"
            :value="clamp(state.fund.saved, 0, 200000000)"
            aria-label="Thanh trượt số tiền đã tích luỹ"
            @input="handleSavedInput"
          />
          <p class="font-mono text-[11px] text-ink-faint tabular-nums">
            {{ formatVND(state.fund.saved) }}
          </p>
        </div>

        <div class="space-y-2">
          <label for="fund-monthly" class="block text-xs font-medium text-ink-muted">
            Chi phí thiết yếu / tháng (₫)
          </label>
          <input
            id="fund-monthly"
            type="number"
            min="0"
            step="500000"
            :value="state.fund.monthly"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 font-mono text-sm text-ink tabular-nums focus:border-cyan-accent focus:outline-none"
            @input="handleMonthlyInput"
          />
          <input
            type="range"
            class="wr-range"
            min="3000000"
            max="50000000"
            step="500000"
            :value="clamp(state.fund.monthly, 3000000, 50000000)"
            aria-label="Thanh trượt chi phí thiết yếu mỗi tháng"
            @input="handleMonthlyInput"
          />
          <p class="font-mono text-[11px] text-ink-faint tabular-nums">
            {{ formatVND(state.fund.monthly) }}/tháng
          </p>
        </div>
      </div>

      <p class="mt-5 border-t border-dashed border-line pt-4 text-xs leading-relaxed text-ink-muted">
        {{ fundGapText }}
      </p>
    </section>

    <!-- CV & Portfolio checklist -->
    <section class="rounded-xl border border-line bg-surface p-6 xl:col-span-3">
      <div class="flex items-center gap-2.5">
        <FileText class="h-4 w-4 text-violet-accent" />
        <h3 class="font-display text-base font-semibold text-ink">CV & Portfolio</h3>
      </div>
      <p class="mt-1 text-xs leading-relaxed text-ink-muted">
        Nhà tuyển dụng tìm bằng chứng phán đoán và tác động — không phải danh sách công cụ.
      </p>

      <ul class="mt-5 space-y-1">
        <li v-for="(item, idx) in state.cv" :key="item.t">
          <label
            class="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2.5 text-sm leading-snug transition-colors hover:bg-surface-hover/60"
            :class="item.done ? 'text-ink-faint line-through' : 'text-ink'"
          >
            <input
              type="checkbox"
              class="wr-check mt-0.5"
              style="--check-accent: #B78CFF"
              :checked="item.done"
              @change="toggleCvItem(idx)"
            />
            <span>{{ item.t }}</span>
          </label>
        </li>
      </ul>

      <p class="mt-4 border-t border-line pt-3 font-mono text-xs text-violet-soft tabular-nums">
        Hoàn thiện: {{ cvDoneCount }}/{{ state.cv.length }}
      </p>
    </section>

    <!-- Network tracker -->
    <section class="rounded-xl border border-line bg-surface p-6 xl:col-span-4">
      <div class="flex items-center gap-2.5">
        <Users class="h-4 w-4 text-cyan-accent" />
        <h3 class="font-display text-base font-semibold text-ink">Mạng lưới · 30 phút/tuần</h3>
      </div>
      <p class="mt-1 text-xs leading-relaxed text-ink-muted">
        Nuôi trước khi cần: 1 bài học ngắn lên LinkedIn và nhắn 1–2 người quen ngành.
      </p>

      <div class="mt-5 flex items-baseline gap-2.5">
        <span
          class="font-mono text-3xl font-bold leading-none tabular-nums"
          :class="weeklyTouchesCount >= 2 ? 'text-emerald-soft' : 'text-violet-soft'"
        >
          {{ weeklyTouchesCount }}/2
        </span>
        <span class="text-xs text-ink-muted">lần chạm tuần này</span>
      </div>

      <form class="mt-4 flex gap-2" @submit.prevent="handleAddTouch">
        <input
          v-model="touchInput"
          type="text"
          placeholder="Bạn vừa tương tác gì? (LinkedIn, nhắn tin…)"
          class="min-w-0 flex-1 rounded-lg border border-line bg-canvas-alt px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
        />
        <button
          type="submit"
          class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-accent px-3.5 py-2 text-xs font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>Ghi</span>
        </button>
      </form>

      <ul class="mt-4 divide-y divide-line/70">
        <li
          v-for="touch in recentTouches"
          :key="touch.id"
          class="flex items-start gap-3 py-3 text-xs"
        >
          <span class="shrink-0 whitespace-nowrap pt-0.5 font-mono text-ink-faint tabular-nums">
            {{ formatDateVN(touch.date) }}
          </span>
          <span class="min-w-0 flex-1 leading-relaxed text-ink-muted">
            {{ touch.note }}
          </span>
          <button
            type="button"
            class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-faint transition-colors hover:bg-coral-accent/15 hover:text-coral-soft"
            title="Xoá lần chạm"
            aria-label="Xoá lần chạm"
            @click="removeNetworkTouch(touch.id)"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </button>
        </li>
        <li v-if="!recentTouches.length" class="py-6 text-center text-xs text-ink-faint">
          Chưa có lần chạm nào — 30 phút tuần này là đủ để bắt đầu.
        </li>
      </ul>
    </section>
  </div>
</template>
