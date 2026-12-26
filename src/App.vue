<script setup lang="ts">
import { computed, ref } from 'vue';
import { Menu, Plus, WifiOff } from 'lucide-vue-next';
import SidebarNav from './components/SidebarNav.vue';
import AppDrawer from './components/AppDrawer.vue';
import ToastHost from './components/ToastHost.vue';
import OverviewView from './views/OverviewView.vue';
import PrioritiesView from './views/PrioritiesView.vue';
import WorkLogView from './views/WorkLogView.vue';
import GoalsView from './views/GoalsView.vue';
import AdvisorView from './views/AdvisorView.vue';
import { usePriorityRoom } from './composables/usePriorityRoom';
import { usePWAInstall } from './composables/usePWAInstall';
import type { TabId } from './types';

const { activeTab, openTaskDrawer, openGoalDrawer } = usePriorityRoom();
const { isOnline } = usePWAInstall();
const mobileNavOpen = ref(false);

const pageMeta: Record<
  TabId,
  { title: string; subtitle: string; ctaLabel: string | null }
> = {
  overview: {
    title: 'Tổng quan',
    subtitle: 'Nhịp chu kỳ 90 ngày · Top 3 việc điểm cao nhất và điểm thực thi',
    ctaLabel: 'Thêm việc',
  },
  priorities: {
    title: 'Ưu tiên',
    subtitle: 'Xếp hạng P1–P4 theo điểm Tác động × Khẩn cấp (1–25)',
    ctaLabel: 'Thêm việc',
  },
  log: {
    title: 'Nhật ký',
    subtitle: 'Ghi lại kết quả đạt được, quyết định quan trọng và nút thắt đã gỡ',
    ctaLabel: null,
  },
  goals: {
    title: 'Mục tiêu',
    subtitle: 'Theo dõi mục tiêu chu kỳ và rà soát định kỳ hằng tuần',
    ctaLabel: 'Thêm mục tiêu',
  },
  advisor: {
    title: 'Cố vấn AI',
    subtitle: 'Phân tích ưu tiên và đề xuất hành động bám sát bảng hiện tại',
    ctaLabel: null,
  },
};

const currentMeta = computed(() => pageMeta[activeTab.value]);

function handlePrimaryCta() {
  if (activeTab.value === 'goals') {
    openGoalDrawer(null);
  } else {
    openTaskDrawer(null, 1);
  }
}
</script>

<template>
  <div class="flex min-h-[100dvh] overflow-x-clip bg-canvas text-ink">
    <SidebarNav :mobile-open="mobileNavOpen" @close="mobileNavOpen = false" />

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas/90 px-3.5 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:min-h-16 sm:gap-4 sm:px-6 lg:px-8">
        <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink lg:hidden"
            aria-label="Mở menu điều hướng"
            @click="mobileNavOpen = true"
          >
            <Menu class="h-4 w-4" />
          </button>

          <div class="flex min-w-0 items-baseline gap-2.5">
            <h1 class="truncate font-display text-base font-semibold text-ink sm:text-lg">
              {{ currentMeta.title }}
            </h1>
            <span class="hidden truncate text-xs text-ink-faint md:inline">
              · {{ currentMeta.subtitle }}
            </span>
          </div>
        </div>

        <button
          v-if="currentMeta.ctaLabel"
          type="button"
          class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-accent px-3 py-2 text-xs font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft sm:px-3.5"
          @click="handlePrimaryCta"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>{{ currentMeta.ctaLabel }}</span>
        </button>
      </header>

      <div
        v-if="!isOnline"
        class="flex items-center justify-center gap-2 border-b border-amber-accent/35 bg-amber-accent/10 px-4 py-1.5 text-xs font-medium text-amber-soft"
        role="status"
      >
        <WifiOff class="h-3.5 w-3.5 shrink-0" />
        <span>Đang ngoại tuyến — thay đổi được lưu tạm trên thiết bị.</span>
      </div>

      <main class="mx-auto w-full min-w-0 max-w-[1380px] flex-1 px-3.5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8">
        <Transition name="fade" mode="out-in">
          <OverviewView v-if="activeTab === 'overview'" key="overview" />
          <PrioritiesView v-else-if="activeTab === 'priorities'" key="priorities" />
          <WorkLogView v-else-if="activeTab === 'log'" key="log" />
          <GoalsView v-else-if="activeTab === 'goals'" key="goals" />
          <AdvisorView v-else key="advisor" />
        </Transition>
      </main>
    </div>

    <AppDrawer />
    <ToastHost />
  </div>
</template>
