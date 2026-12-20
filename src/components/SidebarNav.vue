<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue';
import {
  LayoutDashboard,
  ListChecks,
  FileCheck2,
  Cpu,
  ShieldCheck,
  Download,
  Upload,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  X,
} from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import { formatOneDecimal } from '../constants';
import type { TabId } from '../types';

defineProps<{
  mobileOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const {
  activeTab,
  state,
  taskStats,
  skillMilestonesDone,
  fundMonths,
  riskScore,
  riskBand,
  saveStamp,
  exportJsonBackup,
  importJsonBackup,
  resetToSeed,
} = useWarRoom();

const fileInputRef = ref<HTMLInputElement | null>(null);
const resetArmed = ref(false);
let resetTimer: number | null = null;

const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'plan', label: 'Kế hoạch', icon: ListChecks },
  { id: 'log', label: 'Nhật ký giá trị', icon: FileCheck2 },
  { id: 'skills', label: 'Kỹ năng', icon: Cpu },
  { id: 'exit', label: 'Đường lui', icon: ShieldCheck },
  { id: 'advisor', label: 'Cố vấn AI', icon: Sparkles },
];

function metricFor(id: TabId): string {
  if (id === 'plan') return `${taskStats.value.done}/${taskStats.value.total}`;
  if (id === 'log') return `${state.proofs.length}`;
  if (id === 'skills') return `${skillMilestonesDone.value}/15`;
  if (id === 'exit') return `${formatOneDecimal(fundMonths.value)}th`;
  return '';
}

function selectTab(id: TabId) {
  activeTab.value = id;
  emit('close');
}

function triggerImport() {
  fileInputRef.value?.click();
}

function handleFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  importJsonBackup(file);
  input.value = '';
}

function handleResetClick() {
  if (!resetArmed.value) {
    resetArmed.value = true;
    resetTimer = window.setTimeout(() => {
      resetArmed.value = false;
    }, 4000);
    return;
  }
  if (resetTimer) window.clearTimeout(resetTimer);
  resetArmed.value = false;
  resetToSeed();
}

onBeforeUnmount(() => {
  if (resetTimer) window.clearTimeout(resetTimer);
});
</script>

<template>
  <!-- Mobile backdrop -->
  <Transition name="fade">
    <div
      v-if="mobileOpen"
      class="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden"
      aria-hidden="true"
      @click="emit('close')"
    />
  </Transition>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col border-r border-line bg-canvas-alt transition-transform duration-200 ease-out lg:static lg:translate-x-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
    aria-label="Điều hướng chính"
  >
    <!-- Brand -->
    <div class="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
      <button
        type="button"
        class="flex items-center gap-2.5 text-left focus-visible:outline-none"
        @click="selectTab('overview')"
      >
        <svg
          class="h-6 w-6 shrink-0 text-emerald-accent"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9.5" opacity="0.4" />
          <circle cx="12" cy="12" r="5.5" opacity="0.65" />
          <path d="M12 12L18.5 5.5" stroke-width="2" stroke-linecap="round" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
        <span class="whitespace-nowrap font-display text-[17px] font-bold tracking-tight text-ink">
          QA War Room
        </span>
      </button>

      <button
        type="button"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink lg:hidden"
        aria-label="Đóng menu"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <!-- Navigation links -->
    <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      <button
        v-for="item in navItems"
        :key="item.id"
        type="button"
        class="group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150"
        :class="
          activeTab === item.id
            ? 'bg-surface-elevated text-ink'
            : 'text-ink-muted hover:bg-surface/80 hover:text-ink'
        "
        :aria-current="activeTab === item.id ? 'page' : undefined"
        @click="selectTab(item.id)"
      >
        <span class="flex items-center gap-3 whitespace-nowrap">
          <component
            :is="item.icon"
            class="h-4 w-4 shrink-0 transition-colors"
            :class="
              activeTab === item.id
                ? 'text-emerald-accent'
                : 'text-ink-faint group-hover:text-ink-muted'
            "
          />
          <span>{{ item.label }}</span>
        </span>
        <span
          v-if="metricFor(item.id)"
          class="font-mono text-xs tabular-nums"
          :class="activeTab === item.id ? 'text-cyan-soft' : 'text-ink-faint'"
        >
          {{ metricFor(item.id) }}
        </span>
      </button>
    </nav>

    <!-- Risk snapshot -->
    <div class="border-t border-line px-4 py-4">
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-xs font-medium text-ink-muted">Rủi ro sa thải</span>
        <span class="font-mono text-xs font-semibold tabular-nums" :style="{ color: riskBand.color }">
          {{ riskScore }}/100 · {{ riskBand.label }}
        </span>
      </div>
      <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
        <div
          class="h-full rounded-full transition-all duration-500 ease-out"
          :style="{ width: `${riskScore}%`, backgroundColor: riskBand.color }"
        />
      </div>
    </div>

    <!-- Data management (JSON Backup / Import / Reset) -->
    <div class="space-y-2 border-t border-line px-4 py-4">
      <p class="text-xs font-medium text-ink-muted">Quản lý dữ liệu</p>
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-hover"
          @click="exportJsonBackup"
        >
          <Download class="h-3.5 w-3.5 text-cyan-accent" />
          <span>Sao lưu</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-hover"
          @click="triggerImport"
        >
          <Upload class="h-3.5 w-3.5 text-emerald-accent" />
          <span>Nhập JSON</span>
        </button>
      </div>
      <input
        ref="fileInputRef"
        type="file"
        accept=".json,application/json"
        class="hidden"
        @change="handleFileChange"
      />
      <button
        type="button"
        class="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors"
        :class="
          resetArmed
            ? 'border-coral-accent/70 bg-coral-accent/15 text-coral-soft'
            : 'border-line bg-transparent text-ink-muted hover:border-coral-accent/50 hover:text-coral-soft'
        "
        @click="handleResetClick"
      >
        <AlertTriangle v-if="resetArmed" class="h-3.5 w-3.5" />
        <RotateCcw v-else class="h-3.5 w-3.5" />
        <span>{{ resetArmed ? 'Bấm lần nữa để xác nhận' : 'Khôi phục dữ liệu mẫu' }}</span>
      </button>
      <p class="truncate pt-1 font-mono text-[11px] text-ink-faint tabular-nums">
        {{ saveStamp }}
      </p>
    </div>
  </aside>
</template>
