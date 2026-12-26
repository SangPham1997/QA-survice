<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
  AlertTriangle,
  Bot,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-vue-next';
import AdvisorMessageText from '../components/AdvisorMessageText.vue';
import { usePriorityRoom } from '../composables/usePriorityRoom';
import {
  ADVISOR_STORAGE_KEY,
  LOG_TYPES,
  TASK_CATEGORIES,
  computePriorityScore,
  formatOneDecimal,
  isTaskOverdue,
  uid,
} from '../constants';
import type { AdvisorMessage } from '../types';

const {
  state,
  clampedDay,
  weekLabel,
  phaseInfo,
  executionScore,
  executionBand,
  taskStats,
  overdueCount,
  logHoursTotal,
  goalStats,
} = usePriorityRoom();

function loadMessages(): AdvisorMessage[] {
  try {
    const raw = localStorage.getItem(ADVISOR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is AdvisorMessage =>
          Boolean(
            m &&
              typeof m === 'object' &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim(),
          ),
      )
      .slice(-30);
  } catch {
    return [];
  }
}

const messages = ref<AdvisorMessage[]>(loadMessages());
const draft = ref('');
const includeContext = ref(true);
const isLoading = ref(false);
const errorText = ref('');
const lastFailedPrompt = ref('');
const scrollHost = ref<HTMLElement | null>(null);

watch(
  messages,
  (val) => {
    try {
      localStorage.setItem(ADVISOR_STORAGE_KEY, JSON.stringify(val.slice(-30)));
    } catch {
      // Ignore storage quota errors
    }
  },
  { deep: true },
);

const quickPrompts = [
  'Phân tích toàn bộ danh sách việc hiện tại và đề xuất thứ tự làm 3 việc đầu tiên hôm nay.',
  'Mình đang thấy hơi quá tải — gợi ý việc nào nên làm ngay, lùi lịch, giao lại hoặc bỏ hẳn.',
  'Tóm tắt các kết quả gần đây trong Nhật ký và gợi ý 3 ý chính cho buổi rà soát tuần.',
  'Kiểm tra xem các việc ưu tiên P1–P2 hiện tại có thực sự khớp với các mục tiêu quý của mình không.',
];

const openP1TasksCount = computed(() => taskStats.value.openP1);

function buildSnapshot() {
  const openTasks = state.tasks
    .filter((t) => t.status !== 'done')
    .slice()
    .sort((a, b) => computePriorityScore(b) - computePriorityScore(a) || a.p - b.p)
    .slice(0, 14)
    .map((t) => ({
      p: t.p,
      title: t.title,
      category: TASK_CATEGORIES[t.category].label,
      impact: t.impact,
      urgency: t.urgency,
      score: computePriorityScore(t),
      dueDate: t.dueDate,
      overdue: isTaskOverdue(t),
      status: t.status,
    }));

  const recentLogs = state.logs
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)
    .map((l) => ({
      date: l.date,
      type: LOG_TYPES[l.type].label,
      title: l.title,
      impactNote: l.impactNote,
      hours: l.hours,
    }));

  const goals = state.goals.slice(0, 8).map((g) => ({
    title: g.title,
    done: g.milestones.filter((m) => m.done).length,
    total: g.milestones.length,
    targetDate: g.targetDate,
  }));

  return {
    day: clampedDay.value,
    weekLabel: weekLabel.value,
    phaseLabel: phaseInfo.value.label,
    executionScore: executionScore.value,
    executionLabel: executionBand.value.label,
    northStar: state.northStar,
    weeklyFocus: state.weeklyFocus,
    openTasks,
    doneTasksCount: taskStats.value.done,
    totalTasksCount: taskStats.value.total,
    overdueCount: overdueCount.value,
    recentLogs,
    totalHoursLogged: logHoursTotal.value,
    goals,
  };
}

async function scrollToBottom() {
  await nextTick();
  if (scrollHost.value) {
    scrollHost.value.scrollTop = scrollHost.value.scrollHeight;
  }
}

async function sendPrompt(rawText?: string, isRetry = false) {
  const prompt = (rawText ?? draft.value).trim();
  if (!prompt || isLoading.value) return;

  errorText.value = '';
  lastFailedPrompt.value = '';

  const historyPayload = messages.value
    .slice(-8)
    .map((m) => ({ role: m.role, text: m.text }));

  if (!isRetry) {
    messages.value.push({
      id: uid(),
      role: 'user',
      text: prompt,
      createdAt: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    draft.value = '';
  }

  isLoading.value = true;
  await scrollToBottom();

  try {
    const res = await fetch('/api/advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: prompt,
        history: isRetry ? historyPayload.slice(0, -1) : historyPayload,
        context: includeContext.value ? buildSnapshot() : null,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      error?: string;
    };

    if (!res.ok || !data.reply) {
      throw new Error(
        data.error || 'Không thể kết nối cố vấn AI lúc này. Vui lòng thử lại.',
      );
    }

    messages.value.push({
      id: uid(),
      role: 'assistant',
      text: data.reply,
      createdAt: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  } catch (err: unknown) {
    errorText.value =
      err instanceof Error
        ? err.message
        : 'Không thể kết nối cố vấn AI lúc này. Vui lòng thử lại.';
    lastFailedPrompt.value = prompt;
  } finally {
    isLoading.value = false;
    await scrollToBottom();
  }
}

function handleComposerKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendPrompt();
  }
}

function clearChat() {
  messages.value = [];
  errorText.value = '';
  lastFailedPrompt.value = '';
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-5 sm:gap-6 xl:grid-cols-12">
    <!-- Conversation panel -->
    <section
      class="flex h-[68dvh] min-h-[420px] max-h-[760px] min-w-0 flex-col rounded-xl border border-line bg-surface xl:col-span-8 xl:h-[calc(100dvh-120px)] xl:min-h-[520px] xl:max-h-none"
    >
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-line px-4 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
        <div class="flex min-w-0 items-center gap-2.5">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-accent/35 bg-cyan-accent/10 text-cyan-accent">
            <Bot class="h-4 w-4" />
          </div>
          <div class="min-w-0">
            <h2 class="truncate font-display text-sm font-semibold text-ink">
              Cố vấn ưu tiên & thực thi
            </h2>
            <p class="truncate text-xs text-ink-faint">
              Phân tích theo điểm Tác động × Khẩn cấp và mục tiêu chu kỳ
            </p>
          </div>
        </div>

        <button
          v-if="messages.length"
          type="button"
          class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
          @click="clearChat"
        >
          <Trash2 class="h-3.5 w-3.5" />
          <span>Xoá hội thoại</span>
        </button>
      </div>

      <!-- Messages -->
      <div ref="scrollHost" class="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:px-5 sm:py-5">
        <div
          v-if="!messages.length && !isLoading"
          class="flex min-h-full flex-col items-center justify-center px-1 py-4 text-center sm:px-2 sm:py-8"
        >
          <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-accent/35 bg-emerald-accent/10 text-emerald-accent">
            <Sparkles class="h-5 w-5" />
          </div>
          <h3 class="font-display text-base font-semibold text-ink">
            Bạn cần sắp xếp lại điều gì hôm nay?
          </h3>
          <p class="mt-1.5 max-w-md text-sm text-ink-muted">
            Hỏi cố vấn về thứ tự làm việc, cách cắt giảm việc nhiễu, rà soát hạn chót hoặc
            căn chỉnh lại việc hằng ngày với mục tiêu quý.
          </p>

          <div class="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              v-for="prompt in quickPrompts"
              :key="prompt"
              type="button"
              class="rounded-xl border border-line bg-canvas-alt px-4 py-3 text-left text-xs leading-relaxed text-ink-muted transition-colors hover:border-cyan-accent/60 hover:bg-surface-elevated hover:text-ink"
              @click="sendPrompt(prompt)"
            >
              {{ prompt }}
            </button>
          </div>
        </div>

        <template v-else>
          <div
            v-for="msg in messages"
            :key="msg.id"
            class="flex"
            :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
          >
            <div
              class="max-w-[92%] break-words rounded-xl px-3.5 py-2.5 sm:max-w-[82%] sm:px-4 sm:py-3"
              :class="
                msg.role === 'user'
                  ? 'border border-emerald-accent/30 bg-emerald-accent/12 text-ink'
                  : 'border border-line bg-canvas-alt text-ink-muted'
              "
            >
              <div class="mb-1 flex items-center justify-between gap-4 text-[11px]">
                <span
                  class="font-medium"
                  :class="msg.role === 'user' ? 'text-emerald-soft' : 'text-cyan-soft'"
                >
                  {{ msg.role === 'user' ? 'Bạn' : 'Cố vấn AI' }}
                </span>
                <span class="font-mono text-ink-faint tabular-nums">{{ msg.createdAt }}</span>
              </div>

              <p
                v-if="msg.role === 'user'"
                class="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink"
              >
                {{ msg.text }}
              </p>
              <AdvisorMessageText v-else :text="msg.text" />
            </div>
          </div>

          <div v-if="isLoading" class="flex justify-start">
            <div class="flex items-center gap-2.5 rounded-xl border border-line bg-canvas-alt px-4 py-3 text-xs text-ink-muted">
              <Loader2 class="h-4 w-4 animate-spin text-cyan-accent" />
              <span>Đang đánh giá mức ưu tiên và lập gợi ý…</span>
            </div>
          </div>
        </template>

        <div
          v-if="errorText"
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-coral-accent/45 bg-coral-accent/10 px-4 py-3 text-xs text-coral-soft"
        >
          <span class="flex items-center gap-2">
            <AlertTriangle class="h-4 w-4 shrink-0" />
            <span>{{ errorText }}</span>
          </span>
          <button
            v-if="lastFailedPrompt"
            type="button"
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-coral-accent/50 px-2.5 py-1 font-medium text-ink transition-colors hover:bg-coral-accent/20"
            @click="sendPrompt(lastFailedPrompt, true)"
          >
            <RotateCcw class="h-3 w-3" />
            <span>Thử lại</span>
          </button>
        </div>
      </div>

      <!-- Composer -->
      <form
        class="shrink-0 border-t border-line px-3.5 py-3 sm:px-5 sm:py-4"
        @submit.prevent="sendPrompt()"
      >
        <div class="flex items-end gap-2.5 sm:gap-3">
          <textarea
            v-model="draft"
            rows="2"
            maxlength="2000"
            placeholder="Hỏi cố vấn… (Enter gửi, Shift+Enter xuống dòng)"
            class="max-h-36 min-h-[44px] min-w-0 flex-1 resize-y rounded-lg border border-line bg-canvas-alt px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none sm:min-h-[46px] sm:px-3.5 sm:py-2.5"
            @keydown="handleComposerKeydown"
          />
          <button
            type="submit"
            :disabled="!draft.trim() || isLoading"
            class="inline-flex h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-accent px-3.5 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft disabled:cursor-not-allowed disabled:opacity-45 sm:h-[46px] sm:px-4"
            aria-label="Gửi câu hỏi"
          >
            <Send class="h-4 w-4" />
            <span class="hidden sm:inline">Gửi</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Live context card -->
    <aside class="min-w-0 xl:col-span-4">
      <div class="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <h3 class="font-display text-sm font-semibold text-ink">Ngữ cảnh gửi kèm</h3>
        <p class="mt-0.5 text-xs text-ink-faint">
          Cố vấn chỉ đọc bản tóm tắt này khi bạn bật tuỳ chọn.
        </p>

        <label class="mt-4 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink">
          <input v-model="includeContext" type="checkbox" class="wr-check" />
          <span>Đính kèm dữ liệu bảng hiện tại</span>
        </label>

        <dl
          class="mt-4 space-y-2.5 border-t border-line pt-4 text-xs transition-opacity"
          :class="includeContext ? 'opacity-100' : 'opacity-40'"
        >
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Chu kỳ</dt>
            <dd class="font-mono text-ink tabular-nums">
              Ngày {{ clampedDay }}/90 · {{ weekLabel }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Điểm thực thi</dt>
            <dd class="font-mono font-semibold tabular-nums" :style="{ color: executionBand.color }">
              {{ executionScore }}/100 · {{ executionBand.label }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Việc P1 đang mở</dt>
            <dd class="font-mono text-coral-soft tabular-nums">{{ openP1TasksCount }} việc</dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Việc quá hạn</dt>
            <dd
              class="font-mono tabular-nums"
              :class="overdueCount > 0 ? 'text-coral-soft' : 'text-ink'"
            >
              {{ overdueCount }} việc
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Tiến độ công việc</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ taskStats.done }}/{{ taskStats.total }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Nhật ký kết quả</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ state.logs.length }} mục · {{ formatOneDecimal(logHoursTotal) }}h
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Tiến độ mục tiêu</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ Math.round(goalStats.pct) }}% ({{ goalStats.doneMilestones }}/{{ goalStats.totalMilestones }})
            </dd>
          </div>
        </dl>

        <button
          type="button"
          :disabled="isLoading"
          class="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-accent/45 bg-cyan-accent/10 px-4 py-2.5 text-xs font-semibold text-cyan-soft transition-colors hover:bg-cyan-accent/18 disabled:cursor-not-allowed disabled:opacity-50"
          @click="
            includeContext = true;
            sendPrompt('Dựa trên danh sách việc theo điểm Tác động × Khẩn cấp hiện tại, hãy chỉ ra 1 nút thắt lớn nhất và đề xuất thứ tự hành động thực tế cho hôm nay.');
          "
        >
          <Sparkles class="h-3.5 w-3.5" />
          <span>Phân tích nhanh hôm nay</span>
        </button>
      </div>
    </aside>
  </div>
</template>
