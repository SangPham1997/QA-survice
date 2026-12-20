<script setup lang="ts">
import { computed, ref } from 'vue';
import { Menu, Plus } from 'lucide-vue-next';
import SidebarNav from './components/SidebarNav.vue';
import AppDrawer from './components/AppDrawer.vue';
import ToastHost from './components/ToastHost.vue';
import OverviewView from './views/OverviewView.vue';
import ActionPlanView from './views/ActionPlanView.vue';
import ProofLogView from './views/ProofLogView.vue';
import SkillsView from './views/SkillsView.vue';
import ExitPlanView from './views/ExitPlanView.vue';
import AdvisorView from './views/AdvisorView.vue';
import { useWarRoom } from './composables/useWarRoom';
import type { TabId } from './types';

const { activeTab, openTaskDrawer } = useWarRoom();
const mobileNavOpen = ref(false);

const pageMeta: Record<TabId, { title: string; subtitle: string; showAddTask: boolean }> = {
  overview: {
    title: 'Tổng quan',
    subtitle: 'Trạm chỉ huy 90 ngày · theo dõi tiến độ và rủi ro sa thải',
    showAddTask: true,
  },
  plan: {
    title: 'Kế hoạch hành động',
    subtitle: '4 nhóm ưu tiên từ sống sót ngắn hạn đến định vị dài hạn',
    showAddTask: true,
  },
  log: {
    title: 'Nhật ký giá trị',
    subtitle: 'Ghi nhận rủi ro chặn sớm, bug lớn và giờ tiết kiệm mỗi tuần',
    showAddTask: false,
  },
  skills: {
    title: 'Kỹ năng trọng tâm',
    subtitle: 'Nâng cấp đúng thứ thị trường tuyển dụng QA đang trả tiền',
    showAddTask: false,
  },
  exit: {
    title: 'Đường lui chủ động',
    subtitle: 'Quỹ dự phòng, CV theo kết quả và mạng lưới 30 phút mỗi tuần',
    showAddTask: false,
  },
  advisor: {
    title: 'Cố vấn AI',
    subtitle: 'Trao đổi chiến lược QA/QE bám sát tiến độ thực tế của bạn',
    showAddTask: false,
  },
};

const currentMeta = computed(() => pageMeta[activeTab.value]);
</script>

<template>
  <div class="flex min-h-screen bg-canvas text-ink">
    <SidebarNav :mobile-open="mobileNavOpen" @close="mobileNavOpen = false" />

    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Single-row contextual top header -->
      <header class="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div class="flex min-w-0 items-center gap-3">
          <button
            type="button"
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink lg:hidden"
            aria-label="Mở menu điều hướng"
            @click="mobileNavOpen = true"
          >
            <Menu class="h-4 w-4" />
          </button>

          <div class="flex min-w-0 items-baseline gap-2.5">
            <h1 class="truncate font-display text-lg font-semibold text-ink">
              {{ currentMeta.title }}
            </h1>
            <span class="hidden truncate text-xs text-ink-faint md:inline">
              · {{ currentMeta.subtitle }}
            </span>
          </div>
        </div>

        <button
          v-if="currentMeta.showAddTask"
          type="button"
          class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-accent px-3.5 py-2 text-xs font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          @click="openTaskDrawer(null, 1)"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>Thêm việc</span>
        </button>
      </header>

      <!-- Active workspace view -->
      <main class="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Transition name="fade" mode="out-in">
          <OverviewView v-if="activeTab === 'overview'" key="overview" />
          <ActionPlanView v-else-if="activeTab === 'plan'" key="plan" />
          <ProofLogView v-else-if="activeTab === 'log'" key="log" />
          <SkillsView v-else-if="activeTab === 'skills'" key="skills" />
          <ExitPlanView v-else-if="activeTab === 'exit'" key="exit" />
          <AdvisorView v-else key="advisor" />
        </Transition>
      </main>
    </div>

    <AppDrawer />
    <ToastHost />
  </div>
</template>
