<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Check, FileCheck2, Pencil, Plus, Search, Trash2 } from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import {
  LOG_TYPES,
  formatDateVN,
  formatOneDecimal,
  todayISO,
} from '../constants';
import type { LogSortMode, LogType } from '../types';

const {
  state,
  highlightedLogId,
  logHoursTotal,
  logStreakWeeks,
  addLog,
  openLogDrawer,
  removeLog,
  pushToast,
} = usePriorityRoom();

const form = reactive<{
  type: LogType;
  date: string;
  hours: string;
  title: string;
  detail: string;
  impactNote: string;
}>({
  type: 'outcome',
  date: todayISO(),
  hours: '',
  title: '',
  detail: '',
  impactNote: '',
});

const searchQuery = ref('');
const typeFilter = ref<'all' | LogType>('all');
const sortMode = ref<LogSortMode>('new');

const typeEntries = computed(() =>
  (Object.keys(LOG_TYPES) as LogType[]).map((key) => ({
    key,
    label: LOG_TYPES[key].label,
    color: LOG_TYPES[key].color,
    count: state.logs.filter((l) => l.type === key).length,
  })),
);

const filteredLogs = computed(() => {
  let arr = state.logs.slice();
  if (typeFilter.value !== 'all') {
    arr = arr.filter((l) => l.type === typeFilter.value);
  }
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    arr = arr.filter((l) =>
      `${l.title} ${l.detail} ${l.impactNote}`.toLowerCase().includes(q),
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
    pushToast('Cần nhập tiêu đề ngắn gọn cho mục nhật ký.', 'warn');
    return;
  }
  addLog({
    date: form.date || todayISO(),
    type: form.type,
    title: form.title,
    detail: form.detail,
    impactNote: form.impactNote,
    hours: parseFloat(form.hours) || 0,
  });
  form.title = '';
  form.detail = '';
  form.impactNote = '';
  form.hours = '';
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
    <!-- Add entry form -->
    <form
      class="rounded-xl border border-line bg-surface p-4 sm:p-6 xl:sticky xl:top-20 xl:col-span-4"
      @submit.prevent="handleSubmit"
    >
      <div class="mb-4 flex items-center gap-2">
        <Plus class="h-4 w-4 text-emerald-accent" />
        <h3 class="font-display text-base font-semibold text-ink">Ghi nhận mới</h3>
      </div>
      <p class="mb-5 text-xs leading-relaxed text-ink-muted">
        Lưu lại các kết quả, quyết định quan trọng và nút thắt đã gỡ để rà soát cuối tuần
        và nhìn rõ hiệu quả thực sự của thời gian.
      </p>

      <div class="space-y-4">
        <div>
          <span class="mb-2 block text-xs font-medium text-ink-muted">Loại ghi nhận</span>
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

        <div class="grid grid-cols-1 items-end gap-3 min-[420px]:grid-cols-2">
          <div>
            <label for="wl-date" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Ngày
            </label>
            <input
              id="wl-date"
              v-model="form.date"
              type="date"
              class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 font-mono text-xs text-ink focus:border-cyan-accent focus:outline-none"
            />
          </div>
          <div>
            <label for="wl-hours" class="mb-1.5 block text-xs font-medium text-ink-muted">
              Số giờ (đầu tư / tiết kiệm)
            </label>
            <input
              id="wl-hours"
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
          <label for="wl-title" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Tiêu đề
          </label>
          <input
            id="wl-title"
            v-model="form.title"
            type="text"
            required
            placeholder="VD: Cắt 2 cuộc họp lặp, thêm 3 giờ tập trung mỗi tuần"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <div>
          <label for="wl-detail" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Chi tiết · bối cảnh & cách xử lý
          </label>
          <textarea
            id="wl-detail"
            v-model="form.detail"
            rows="3"
            placeholder="Bối cảnh → quyết định hoặc hành động → kết quả cụ thể"
            class="w-full resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
          />
        </div>

        <div>
          <label for="wl-impact" class="mb-1.5 block text-xs font-medium text-ink-muted">
            Tác động / kết quả đo lường được
          </label>
          <input
            id="wl-impact"
            v-model="form.impactNote"
            type="text"
            placeholder="VD: Giảm 40% thời gian chờ duyệt hoặc giải phóng 4h/tuần"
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

    <!-- Log list -->
    <div class="space-y-4 xl:col-span-8">
      <div class="space-y-3 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <div class="relative w-full min-w-0 sm:flex-1">
            <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Tìm trong nhật ký…"
              aria-label="Tìm trong nhật ký"
              class="w-full rounded-lg border border-line bg-canvas-alt py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            />
          </div>

          <select
            v-model="sortMode"
            aria-label="Sắp xếp nhật ký"
            class="w-full rounded-lg border border-line bg-canvas-alt px-3 py-2 text-xs font-medium text-ink focus:border-cyan-accent focus:outline-none sm:w-auto"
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
            Tất cả <span class="ml-1 font-mono text-ink-faint tabular-nums">{{ state.logs.length }}</span>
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

      <!-- Summary line -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-ink-muted">
        <span>
          <strong class="font-mono font-semibold text-ink tabular-nums">{{ state.logs.length }}</strong>
          mục ghi nhận
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong class="font-mono font-semibold text-emerald-soft tabular-nums">
            {{ formatOneDecimal(logHoursTotal) }}h
          </strong>
          đầu tư / tiết kiệm
        </span>
        <span aria-hidden="true">·</span>
        <span v-if="logStreakWeeks >= 2">
          Chuỗi
          <strong class="font-mono font-semibold text-amber-soft tabular-nums">
            {{ logStreakWeeks }}
          </strong>
          tuần liên tiếp có ghi
        </span>
        <span v-else>Ghi đều mỗi tuần để giữ mạch theo dõi</span>
      </div>

      <!-- Entries -->
      <div v-if="filteredLogs.length" class="space-y-3">
        <article
          v-for="log in filteredLogs"
          :key="log.id"
          class="group rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5"
          :class="highlightedLogId === log.id ? 'border-emerald-accent/60 bg-emerald-accent/5' : ''"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-mono text-ink-faint tabular-nums">{{ formatDateVN(log.date) }}</span>
              <span aria-hidden="true" class="text-ink-faint">·</span>
              <span
                class="font-medium"
                :style="{ color: LOG_TYPES[log.type].color }"
              >
                {{ LOG_TYPES[log.type].label }}
              </span>
              <template v-if="log.hours > 0">
                <span aria-hidden="true" class="text-ink-faint">·</span>
                <span class="font-mono text-cyan-soft tabular-nums">
                  {{ formatOneDecimal(log.hours) }}h
                </span>
              </template>
            </div>

            <div class="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-surface-elevated hover:text-cyan-soft"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa nhật ký"
                @click="openLogDrawer(log.id)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-faint hover:bg-coral-accent/15 hover:text-coral-soft"
                title="Xoá"
                aria-label="Xoá nhật ký"
                @click="removeLog(log.id)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <h4 class="mt-2 font-display text-[15.5px] font-semibold text-ink">
            {{ log.title }}
          </h4>
          <p v-if="log.detail" class="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {{ log.detail }}
          </p>
          <p v-if="log.impactNote" class="mt-3 border-t border-line/70 pt-2.5 text-xs text-amber-soft">
            Tác động: {{ log.impactNote }}
          </p>
        </article>
      </div>

      <div
        v-else
        class="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong px-6 py-12 text-center"
      >
        <FileCheck2 class="mb-3 h-7 w-7 text-ink-faint" />
        <p class="text-sm font-medium text-ink">Chưa có mục nhật ký khớp bộ lọc</p>
        <p class="mt-1 max-w-md text-xs text-ink-muted">
          Hãy ghi một kết quả hoặc quyết định ở biểu mẫu bên trái, hoặc xoá bộ lọc để xem tất cả.
        </p>
      </div>
    </div>
  </div>
</template>
