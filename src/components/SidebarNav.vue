<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue';
import {
  LayoutDashboard,
  Layers,
  FileCheck2,
  Target,
  Sparkles,
  Download,
  Upload,
  RotateCcw,
  AlertTriangle,
  LogIn,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import PWAInstallButton from './PWAInstallButton.vue';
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
  goalStats,
  executionScore,
  executionBand,
  currentUser,
  authBusy,
  syncBusy,
  syncError,
  saveStamp,
  handleGoogleSignIn,
  handleSignOut,
  retryCloudSync,
  exportJsonBackup,
  importJsonBackup,
  resetToSeed,
} = usePriorityRoom();

const fileInputRef = ref<HTMLInputElement | null>(null);
const resetArmed = ref(false);
let resetTimer: number | null = null;

const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'priorities', label: 'Ưu tiên', icon: Layers },
  { id: 'log', label: 'Nhật ký', icon: FileCheck2 },
  { id: 'goals', label: 'Mục tiêu', icon: Target },
  { id: 'advisor', label: 'Cố vấn AI', icon: Sparkles },
];

function metricFor(id: TabId): string {
  if (id === 'priorities') return `${taskStats.value.open}`;
  if (id === 'log') return `${state.logs.length}`;
  if (id === 'goals') return `${Math.round(goalStats.value.pct)}%`;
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
    class="fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[min(264px,85vw)] shrink-0 flex-col overflow-y-auto border-r border-line bg-canvas-alt pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:w-[256px] lg:translate-x-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
    aria-label="Điều hướng chính"
  >
    <!-- Brand -->
    <div class="flex h-14 shrink-0 items-center justify-between border-b border-line px-5 sm:h-16">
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
          stroke-width="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="4.5" opacity="0.45" />
          <path d="M7.5 8.5h9M7.5 12.5h6.5M7.5 16.5h4" stroke-linecap="round" />
        </svg>
        <span class="whitespace-nowrap font-display text-[17px] font-bold tracking-tight text-ink">
          Priority Room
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
    <nav class="shrink-0 space-y-1 px-3 py-3 lg:flex-1 lg:overflow-y-auto lg:py-4">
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

    <!-- Execution snapshot -->
    <div class="border-t border-line px-4 py-4">
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-xs font-medium text-ink-muted">Điểm thực thi</span>
        <span
          class="font-mono text-xs font-semibold tabular-nums"
          :style="{ color: executionBand.color }"
        >
          {{ executionScore }}/100 · {{ executionBand.label }}
        </span>
      </div>
      <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
        <div
          class="h-full rounded-full transition-all duration-500 ease-out"
          :style="{ width: `${executionScore}%`, backgroundColor: executionBand.color }"
        />
      </div>
    </div>

    <!-- Account & sync -->
    <div class="space-y-2.5 border-t border-line px-4 py-4">
      <p class="text-xs font-medium text-ink-muted">Tài khoản</p>

      <button
        v-if="!currentUser"
        type="button"
        :disabled="authBusy"
        class="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-cyan-accent/45 bg-cyan-accent/10 px-3 py-2 text-xs font-semibold text-cyan-soft transition-colors hover:bg-cyan-accent/18 disabled:cursor-not-allowed disabled:opacity-50"
        @click="handleGoogleSignIn"
      >
        <LogIn class="h-3.5 w-3.5" />
        <span>{{ authBusy ? 'Đang kết nối…' : 'Đăng nhập Google' }}</span>
      </button>

      <div v-else class="space-y-2">
        <div class="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 py-2">
          <img
            v-if="currentUser.photoURL"
            :src="currentUser.photoURL"
            :alt="currentUser.displayName || currentUser.email"
            referrerpolicy="no-referrer"
            class="h-7 w-7 shrink-0 rounded-full object-cover"
          />
          <div
            v-else
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-accent/15 font-display text-xs font-semibold text-emerald-accent"
          >
            {{ (currentUser.displayName || currentUser.email || 'U').slice(0, 1).toUpperCase() }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-medium text-ink">
              {{ currentUser.displayName || currentUser.email }}
            </p>
            <p v-if="currentUser.displayName && currentUser.email" class="truncate text-[11px] text-ink-faint">
              {{ currentUser.email }}
            </p>
          </div>
          <button
            type="button"
            :disabled="authBusy"
            class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink disabled:opacity-50"
            title="Đăng xuất"
            aria-label="Đăng xuất"
            @click="handleSignOut"
          >
            <LogOut class="h-3.5 w-3.5" />
          </button>
        </div>

        <div
          v-if="syncError"
          class="flex items-center justify-between gap-2 rounded-lg border border-coral-accent/40 bg-coral-accent/10 px-2.5 py-1.5 text-[11px] text-coral-soft"
        >
          <span class="truncate">{{ syncError }}</span>
          <button
            type="button"
            :disabled="syncBusy"
            class="inline-flex shrink-0 items-center gap-1 font-medium text-ink hover:underline disabled:opacity-50"
            @click="retryCloudSync"
          >
            <RefreshCw class="h-3 w-3" :class="syncBusy ? 'animate-spin' : ''" />
            <span>Thử lại</span>
          </button>
        </div>
      </div>

      <p v-if="!currentUser" class="text-[11px] leading-snug text-ink-faint">
        Đăng nhập để lưu và đồng bộ dữ liệu trên nhiều thiết bị.
      </p>
    </div>

    <!-- PWA Install -->
    <PWAInstallButton />

    <!-- Data management -->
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
