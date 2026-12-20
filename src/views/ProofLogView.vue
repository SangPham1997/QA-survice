<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Check, FileCheck2, Pencil, Plus, Search, Trash2 } from 'lucide-vue-next';
import { useWarRoom } from '../composables/useWarRoom';
import {
  PROOF_TYPES,
  formatDateVN,
  formatOneDecimal,
  todayISO,
} from '../constants';
import type { ProofSortMode, ProofType } from '../types';

const {
  state,
  highlightedProofId,
  proofHoursTotal,
  proofStreakWeeks,
  addProof,
  openProofDrawer,
  removeProof,
  pushToast,
} = useWarRoom();

const form = reactive<{
  type: ProofType;
  date: string;
  hours: string;
  title: string;
  detail: string;
  impact: string;
}>({
  type: 'risk',
  date: todayISO(),
  hours: '',
  title: '',
  detail: '',
  impact: '',
});

const searchQuery = ref('');
const typeFilter = ref<'all' | ProofType>('all');
const sortMode = ref<ProofSortMode>('new');

const typeEntries = computed(() =>
  (Object.keys(PROOF_TYPES) as ProofType[]).map((key) => ({
    key,
    label: PROOF_TYPES[key].label,
    color: PROOF_TYPES[key].color,
    count: state.proofs.filter((p) => p.type === key).length,
  })),
);

const filteredProofs = computed(() => {
  let arr = state.proofs.slice();
  if (typeFilter.value !== 'all') {
    arr = arr.filter((p) => p.type === typeFilter.value);
  }
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    arr = arr.filter((p) =>
      `${p.title} ${p.detail} ${p.impact}`.toLowerCase().includes(q),
    );
  }
  if (sortMode.value === 'new') {
    arr.sort((a, b) => b.date.localeCompare(a.date));
  } else if (sortMode.value === 'old') {
    arr.sort((a, b) => a.date.localeCompare(b.date));
  } else {
    arr.sort((a, b) => (Number(b.hours) || 0) - (Number(a.hours) || 0));
  }
  return arr;
});

function handleSubmit() {
  if (!form.title.trim()) {
    pushToast('Cần nhập tiêu đề ngắn gọn cho bằng chứng này.', 'warn');
    return;
  }
  addProof({
    date: form.date || todayISO(),
    type: form.type,
    title: form.title,
    detail: form.detail,
    impact: form.impact,
    hours: parseFloat(form.hours) || 0,
  });
  form.title = '';
  form.detail = '';
  form.impact = '';
  form.hours = '';
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
    <!-- Add proof form -->
    <form
      class="rounded-xl border border-line bg-surface p-6 xl:sticky xl:top-20 xl:col-span-4"
      @submit.prevent="handleSubmit"
    >
      <div class="mb-4 flex items-center gap-2">
        <Plus class="h-4 w-4 text-emerald-accent" />
        <h3 class="font-display text-base font-semibold text-ink">Ghi bằng chứng mới</h3>
      </div>
      <p class="mb-5 text-xs leading-relaxed text-ink-muted">
        Thứ vô hình là thứ bị cắt trước. Ghi ngay khi bạn chặn sớm rủi ro, ngăn bug lớn hoặc
        tiết kiệm thời gian cho team.
      </p>

      <div class="space-y-4">
        <div>
          <span class="mb-2 block text-xs font-medium text-ink-muted">Loại bằng chứng</span>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="item in typeEntries"
              :key="item.key"
              type="button"
              class="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors"
              :class="
                form.type === item.key
                  ? 'border-transparent bg-surface-elevated text-ink'
                  : 'border-line bg-canvas-alt text-ink-muted hover:text-ink'
              "
              :style="
                form.type === item.key
                  ? { boxShadow: `inset 0 0 0 1px ${item.color}` }
                  : undefined
              "
              @click="form.type = item.key"
            >
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                :style="{ backgroundColor: item.color }"
                aria-hidden="true"
              />
              <span class="truncate">{{ item.label }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="pf-date" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Ngày
            </label>
            <input
              id="pf-date"
              v-model="form.date"
              type="date"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 font-mono text-xs text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>
          <div>
            <label for="pf-hours" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Giờ tiết kiệm / tuần
            </label>
            <input
              id="pf-hours"
              v-model="form.hours"
              type="number"
              min="0"
              step="0.5"
              placeholder="0"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-cyan-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label for="pf-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Tiêu đề
          </label>
          <input
            id="pf-title"
            v-model="form.title"
            type="text"
            required
            placeholder="VD: Chặn race condition luồng thanh toán"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <div>
          <label for="pf-detail" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Chi tiết · chuyện gì đã xảy ra
          </label>
          <textarea
            id="pf-detail"
            v-model="form.detail"
            rows="3"
            placeholder="Bối cảnh → hành động của bạn → kết quả cụ thể"
            class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <div>
          <label for="pf-impact" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Tác động kinh doanh
          </label>
          <input
            id="pf-impact"
            v-model="form.impact"
            type="text"
            placeholder="VD: tránh hotfix 2 ngày, bảo vệ ~3% đơn giờ cao điểm"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
        >
          <Check class="h-4 w-4" />
          <span>Lưu vào nhật ký</span>
        </button>
      </div>
    </form>

    <!-- Proof entries list -->
    <div class="space-y-4 xl:col-span-8">
      <!-- Filter bar -->
      <div class="space-y-3 rounded-xl border border-line bg-surface p-4">
        <div class="flex flex-wrap items-center gap-3">
          <div class="relative min-w-[200px] flex-1">
            <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Tìm bằng chứng…"
              aria-label="Tìm bằng chứng"
              class="w-full rounded-lg border border-line bg-canvas-alt py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <select
            v-model="sortMode"
            aria-label="Sắp xếp nhật ký"
            class="rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink focus:border-cyan-accent focus:outline-none"
          >
            <option value="new">Mới nhất</option>
            <option value="old">Cũ nhất</option>
            <option value="hours">Nhiều giờ nhất</option>
          </select>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
            :class="
              typeFilter === 'all'
                ? 'bg-surface-elevated text-ink'
                : 'text-ink-muted hover:bg-canvas-alt hover:text-ink'
            "
            @click="typeFilter = 'all'"
          >
            Tất cả <span class="ml-1 font-mono text-ink-faint tabular-nums">{{ state.proofs.length }}</span>
          </button>
          <button
            v-for="item in typeEntries"
            :key="item.key"
            type="button"
            class="flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
            :class="
              typeFilter === item.key
                ? 'bg-surface-elevated text-ink'
                : 'text-ink-muted hover:bg-canvas-alt hover:text-ink'
            "
            @click="typeFilter = item.key"
          >
            <span
              class="h-1.5 w-1.5 rounded-full"
              :style="{ backgroundColor: item.color }"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
            <span class="font-mono text-ink-faint tabular-nums">{{ item.count }}</span>
          </button>
        </div>
      </div>

      <!-- Summary line (unboxed metadata) -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-ink-muted">
        <span>
          <strong class="font-mono font-semibold text-ink tabular-nums">{{ state.proofs.length }}</strong>
          mục bằng chứng
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong class="font-mono font-semibold text-emerald-soft tabular-nums">
            {{ formatOneDecimal(proofHoursTotal) }}h/tuần
          </strong>
          giải phóng
        </span>
        <span aria-hidden="true">·</span>
        <span v-if="proofStreakWeeks >= 2">
          Chuỗi
          <strong class="font-mono font-semibold text-amber-soft tabular-nums">
            {{ proofStreakWeeks }}
          </strong>
          tuần liên tiếp có ghi
        </span>
        <span v-else>Ghi đều mỗi tuần để giữ chuỗi bằng chứng</span>
      </div>

      <!-- Entries -->
      <div v-if="filteredProofs.length" class="space-y-3">
        <article
          v-for="proof in filteredProofs"
          :key="proof.id"
          class="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong"
          :class="highlightedProofId === proof.id ? 'border-emerald-accent/60 bg-emerald-accent/5' : ''"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-mono text-ink-faint tabular-nums">{{ formatDateVN(proof.date) }}</span>
              <span aria-hidden="true" class="text-ink-faint">·</span>
              <span
                class="font-medium"
                :style="{ color: PROOF_TYPES[proof.type].color }"
              >
                {{ PROOF_TYPES[proof.type].label }}
              </span>
              <template v-if="proof.hours > 0">
                <span aria-hidden="true" class="text-ink-faint">·</span>
                <span class="font-mono text-cyan-soft tabular-nums">
                  +{{ formatOneDecimal(proof.hours) }}h/tuần
                </span>
              </template>
            </div>

            <div class="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-surface-elevated hover:text-cyan-soft"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa bằng chứng"
                @click="openProofDrawer(proof.id)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-coral-accent/15 hover:text-coral-soft"
                title="Xoá"
                aria-label="Xoá bằng chứng"
                @click="removeProof(proof.id)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <h4 class="mt-2 font-display text-[15.5px] font-semibold text-ink">
            {{ proof.title }}
          </h4>
          <p v-if="proof.detail" class="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {{ proof.detail }}
          </p>
          <p v-if="proof.impact" class="mt-3 border-t border-line/70 pt-2.5 text-xs text-amber-soft">
            Tác động: {{ proof.impact }}
          </p>
        </article>
      </div>

      <div
        v-else
        class="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong px-6 py-12 text-center"
      >
        <FileCheck2 class="mb-3 h-7 w-7 text-ink-faint" />
        <p class="text-sm font-medium text-ink">Chưa có bằng chứng khớp bộ lọc</p>
        <p class="mt-1 max-w-md text-xs text-ink-muted">
          Hãy ghi mục đầu tiên ở biểu mẫu bên trái hoặc xoá bộ lọc để xem toàn bộ nhật ký.
        </p>
      </div>
    </div>
  </div>
</template>
