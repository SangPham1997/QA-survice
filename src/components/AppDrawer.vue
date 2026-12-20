<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue';
import { ArrowDown, ArrowUp, Check, Trash2, X } from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import { IMPACT_META, PRIORITIES, PROOF_TYPES, todayISO } from '../constants';
import type { ImpactKey, Priority, ProofType } from '../types';

const {
  drawer,
  state,
  closeDrawer,
  addTask,
  updateTask,
  removeTask,
  moveTaskInLane,
  updateProof,
  removeProof,
  pushToast,
} = useWarRoom();

const taskForm = reactive<{
  title: string;
  p: Priority;
  week: string;
  impact: ImpactKey;
  note: string;
  done: boolean;
}>({
  title: '',
  p: 1,
  week: 'W1',
  impact: 'vua',
  note: '',
  done: false,
});

const proofForm = reactive<{
  date: string;
  type: ProofType;
  title: string;
  detail: string;
  impact: string;
  hours: number;
}>({
  date: todayISO(),
  type: 'risk',
  title: '',
  detail: '',
  impact: '',
  hours: 0,
});

const isEditingTask = computed(
  () => drawer.value.open && drawer.value.mode === 'task' && Boolean(drawer.value.taskId),
);

const drawerTitle = computed(() => {
  if (!drawer.value.open) return '';
  if (drawer.value.mode === 'task') {
    return drawer.value.taskId ? 'Chi tiết công việc' : 'Thêm công việc mới';
  }
  return 'Chỉnh sửa bằng chứng';
});

watch(
  drawer,
  (val) => {
    if (!val.open) return;
    if (val.mode === 'task') {
      const existing = val.taskId
        ? state.tasks.find((t) => t.id === val.taskId)
        : null;
      if (existing) {
        taskForm.title = existing.title;
        taskForm.p = existing.p;
        taskForm.week = existing.week;
        taskForm.impact = existing.impact;
        taskForm.note = existing.note;
        taskForm.done = existing.done;
      } else {
        taskForm.title = '';
        taskForm.p = val.presetP;
        taskForm.week = val.presetP === 1 ? 'W1' : val.presetP === 2 ? 'Hằng tuần' : 'M1';
        taskForm.impact = 'vua';
        taskForm.note = '';
        taskForm.done = false;
      }
    } else if (val.mode === 'proof') {
      const existing = state.proofs.find((p) => p.id === val.proofId);
      if (existing) {
        proofForm.date = existing.date;
        proofForm.type = existing.type;
        proofForm.title = existing.title;
        proofForm.detail = existing.detail;
        proofForm.impact = existing.impact;
        proofForm.hours = existing.hours;
      }
    }
  },
  { immediate: true },
);

function submitTask() {
  if (!drawer.value.open || drawer.value.mode !== 'task') return;
  if (!taskForm.title.trim()) {
    pushToast('Tiêu đề công việc không được để trống.', 'warn');
    return;
  }
  if (drawer.value.taskId) {
    updateTask(drawer.value.taskId, { ...taskForm });
  } else {
    addTask({ ...taskForm });
  }
  closeDrawer();
}

function submitProof() {
  if (!drawer.value.open || drawer.value.mode !== 'proof') return;
  if (!proofForm.title.trim()) {
    pushToast('Tiêu đề bằng chứng không được để trống.', 'warn');
    return;
  }
  updateProof(drawer.value.proofId, { ...proofForm });
  closeDrawer();
}

function handleDelete() {
  if (!drawer.value.open) return;
  if (drawer.value.mode === 'task' && drawer.value.taskId) {
    const id = drawer.value.taskId;
    closeDrawer();
    removeTask(id);
  } else if (drawer.value.mode === 'proof') {
    const id = drawer.value.proofId;
    closeDrawer();
    removeProof(id);
  }
}

function handleMove(dir: -1 | 1) {
  if (!drawer.value.open || drawer.value.mode !== 'task' || !drawer.value.taskId) return;
  moveTaskInLane(drawer.value.taskId, dir);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && drawer.value.open) {
    closeDrawer();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Transition name="fade">
    <div
      v-if="drawer.open"
      class="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]"
      aria-hidden="true"
      @click="closeDrawer"
    />
  </Transition>

  <Transition name="slide-right">
    <aside
      v-if="drawer.open"
      class="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col border-l border-line-strong bg-surface shadow-2xl"
      role="dialog"
      aria-modal="true"
      :aria-label="drawerTitle"
    >
      <div class="flex h-16 shrink-0 items-center justify-between border-b border-line px-6">
        <h3 class="font-display text-base font-semibold text-ink">{{ drawerTitle }}</h3>
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
          aria-label="Đóng ngăn kéo"
          @click="closeDrawer"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Task Form -->
      <form
        v-if="drawer.mode === 'task'"
        class="flex flex-1 flex-col overflow-y-auto px-6 py-5"
        @submit.prevent="submitTask"
      >
        <div class="space-y-4">
          <div>
            <label for="dw-task-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tiêu đề công việc
            </label>
            <input
              id="dw-task-title"
              v-model="taskForm.title"
              type="text"
              required
              placeholder="VD: Lập bảng rủi ro cho luồng thanh toán"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="dw-task-p" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Nhóm ưu tiên
              </label>
              <select
                id="dw-task-p"
                v-model.number="taskForm.p"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
              >
                <option v-for="p in ([1, 2, 3, 4] as Priority[])" :key="p" :value="p">
                  P{{ p }} · {{ PRIORITIES[p].name }}
                </option>
              </select>
            </div>
            <div>
              <label for="dw-task-week" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Tuần / tháng
              </label>
              <input
                id="dw-task-week"
                v-model="taskForm.week"
                type="text"
                placeholder="W1, M1–2..."
                class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 font-mono text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label for="dw-task-impact" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Mức tác động giảm rủi ro
            </label>
            <select
              id="dw-task-impact"
              v-model="taskForm.impact"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            >
              <option v-for="(meta, key) in IMPACT_META" :key="key" :value="key">
                {{ meta.label }} (−{{ meta.weight }} điểm rủi ro)
              </option>
            </select>
          </div>

          <div>
            <label for="dw-task-note" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Ghi chú thực thi
            </label>
            <textarea
              id="dw-task-note"
              v-model="taskForm.note"
              rows="4"
              placeholder="Cách làm cụ thể, tiêu chí hoàn thành, người cần trao đổi..."
              class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <label
            v-if="isEditingTask"
            class="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-ink"
          >
            <input v-model="taskForm.done" type="checkbox" class="wr-check" />
            <span>Đã hoàn thành công việc này</span>
          </label>

          <div v-if="isEditingTask" class="flex items-center gap-2 pt-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              @click="handleMove(-1)"
            >
              <ArrowUp class="h-3.5 w-3.5" />
              <span>Dời lên</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              @click="handleMove(1)"
            >
              <ArrowDown class="h-3.5 w-3.5" />
              <span>Dời xuống</span>
            </button>
          </div>
        </div>

        <div class="mt-auto flex items-center gap-3 border-t border-line pt-5">
          <button
            type="submit"
            class="inline-flex items-center gap-2 rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          >
            <Check class="h-4 w-4" />
            <span>{{ isEditingTask ? 'Lưu thay đổi' : 'Thêm công việc' }}</span>
          </button>
          <button
            v-if="isEditingTask"
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-coral-accent/40 px-3.5 py-2.5 text-sm font-medium text-coral-soft transition-colors hover:bg-coral-accent/15"
            @click="handleDelete"
          >
            <Trash2 class="h-4 w-4" />
            <span>Xoá</span>
          </button>
        </div>
      </form>

      <!-- Proof Form -->
      <form
        v-else-if="drawer.mode === 'proof'"
        class="flex flex-1 flex-col overflow-y-auto px-6 py-5"
        @submit.prevent="submitProof"
      >
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="dw-proof-date" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Ngày ghi nhận
              </label>
              <input
                id="dw-proof-date"
                v-model="proofForm.date"
                type="date"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 font-mono text-sm text-ink focus:border-cyan-accent focus:outline-none"
              />
            </div>
            <div>
              <label for="dw-proof-hours" class="mb-1.5 block text-xs font-medium text-ink-muted">
                Giờ tiết kiệm / tuần
              </label>
              <input
                id="dw-proof-hours"
                v-model.number="proofForm.hours"
                type="number"
                min="0"
                step="0.5"
                class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums focus:border-cyan-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label for="dw-proof-type" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Loại bằng chứng
            </label>
            <select
              id="dw-proof-type"
              v-model="proofForm.type"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            >
              <option v-for="(meta, key) in PROOF_TYPES" :key="key" :value="key">
                {{ meta.label }}
              </option>
            </select>
          </div>

          <div>
            <label for="dw-proof-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tiêu đề
            </label>
            <input
              id="dw-proof-title"
              v-model="proofForm.title"
              type="text"
              required
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div>
            <label for="dw-proof-detail" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Chi tiết thực tế
            </label>
            <textarea
              id="dw-proof-detail"
              v-model="proofForm.detail"
              rows="4"
              class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <div>
            <label for="dw-proof-impact" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Tác động kinh doanh
            </label>
            <input
              id="dw-proof-impact"
              v-model="proofForm.impact"
              type="text"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>
        </div>

        <div class="mt-auto flex items-center gap-3 border-t border-line pt-5">
          <button
            type="submit"
            class="inline-flex items-center gap-2 rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
          >
            <Check class="h-4 w-4" />
            <span>Lưu thay đổi</span>
          </button>
          <button
            type="button"
            class="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-coral-accent/40 px-3.5 py-2.5 text-sm font-medium text-coral-soft transition-colors hover:bg-coral-accent/15"
            @click="handleDelete"
          >
            <Trash2 class="h-4 w-4" />
            <span>Xoá</span>
          </button>
        </div>
      </form>
    </aside>
  </Transition>
</template>
