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
import { useWarRoom } from '../composables/useWarRoom';
import {
  IMPACT_META,
  PROOF_TYPES,
  SKILLS_META,
  formatOneDecimal,
  uid,
} from '../constants';
import type { AdvisorMessage, SkillKey } from '../types';

const CHAT_LS_KEY = 'qa-warroom-advisor-v1';

const {
  state,
  clampedDay,
  weekLabel,
  phaseInfo,
  riskScore,
  riskBand,
  taskStats,
  proofHoursTotal,
  skillMilestonesDone,
  fundMonths,
  weeklyTouchesCount,
} = useWarRoom();

function loadMessages(): AdvisorMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_LS_KEY);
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
      localStorage.setItem(CHAT_LS_KEY, JSON.stringify(val.slice(-30)));
    } catch {
      // Ignore storage quota issues for chat history
    }
  },
  { deep: true },
);

const quickPrompts = [
  'Đánh giá rủi ro hiện tại và chọn ra 3 việc cụ thể mình nên ưu tiên nhất trong tuần này.',
  'Soạn giúp mình khung trao đổi 15 phút với lead để đàm phán phạm vi công việc bằng dữ liệu rủi ro.',
  'Gợi ý cách viết lại 1–2 bằng chứng giá trị gần đây thành ngôn ngữ kinh doanh dễ thuyết phục trong buổi 1:1.',
  'Xem tiến độ kỹ năng và đường lui của mình hiện tại còn điểm mù nào cần bổ sung sớm không?',
];

const openP1Count = computed(
  () => state.tasks.filter((t) => t.p === 1 && !t.done).length,
);

function buildSnapshot() {
  const openTasks = state.tasks
    .filter((t) => !t.done)
    .slice()
    .sort(
      (a, b) =>
        a.p - b.p || IMPACT_META[b.impact].weight - IMPACT_META[a.impact].weight,
    )
    .slice(0, 12)
    .map((t) => ({
      p: t.p,
      week: t.week,
      impact: IMPACT_META[t.impact].label.toLowerCase(),
      title: t.title,
    }));

  const recentProofs = state.proofs
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)
    .map((p) => ({
      date: p.date,
      type: PROOF_TYPES[p.type].label,
      title: p.title,
      impact: p.impact,
      hours: p.hours,
    }));

  const skills = (Object.keys(SKILLS_META) as SkillKey[]).map((key) => ({
    name: SKILLS_META[key].name,
    done: state.skills[key].m.filter(Boolean).length,
    total: 5,
  }));

  return {
    day: clampedDay.value,
    weekLabel: weekLabel.value,
    phaseLabel: phaseInfo.value.label,
    riskScore: riskScore.value,
    riskLabel: riskBand.value.label,
    northStar: state.northStar,
    weeklyFocus: state.weeklyFocus,
    openTasks,
    doneTasksCount: taskStats.value.done,
    totalTasksCount: taskStats.value.total,
    recentProofs,
    totalHoursSaved: proofHoursTotal.value,
    skills,
    fundMonths: fundMonths.value,
    fundTarget: state.fund.target,
    weeklyTouches: weeklyTouchesCount.value,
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
  <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
    <!-- Conversation panel -->
    <section
      class="flex h-[calc(100vh-140px)] min-h-[540px] flex-col rounded-xl border border-line bg-surface xl:col-span-8"
    >
      <!-- Top bar -->
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-accent/35 bg-cyan-accent/10 text-cyan-accent">
            <Bot class="h-4 w-4" />
          </div>
          <div>
            <h2 class="font-display text-sm font-semibold text-ink">
              Cố vấn chiến lược QA/QE
            </h2>
            <p class="text-xs text-ink-faint">
              Phân tích dựa trên tiến độ thực tế trong bảng của bạn
            </p>
          </div>
        </div>

        <button
          v-if="messages.length"
          type="button"
          class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-canvas-alt px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
          @click="clearChat"
        >
          <Trash2 class="h-3.5 w-3.5" />
          <span>Xoá hội thoại</span>
        </button>
      </div>

      <!-- Messages scroll area -->
      <div ref="scrollHost" class="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        <!-- Empty welcome state -->
        <div
          v-if="!messages.length && !isLoading"
          class="flex h-full flex-col items-center justify-center px-2 py-8 text-center"
        >
          <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-accent/35 bg-emerald-accent/10 text-emerald-accent">
            <Sparkles class="h-5 w-5" />
          </div>
          <h3 class="font-display text-base font-semibold text-ink">
            Bạn muốn tháo gỡ nút thắt nào hôm nay?
          </h3>
          <p class="mt-1.5 max-w-md text-sm text-ink-muted">
            Hỏi về cách ưu tiên công việc, đàm phán phạm vi với lead, cách trình bày giá trị
            hoặc chuẩn bị phương án B.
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

        <!-- Chat history -->
        <template v-else>
          <div
            v-for="msg in messages"
            :key="msg.id"
            class="flex"
            :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
          >
            <div
              class="max-w-[88%] rounded-xl px-4 py-3 sm:max-w-[82%]"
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
                class="whitespace-pre-wrap text-sm leading-relaxed text-ink"
              >
                {{ msg.text }}
              </p>
              <AdvisorMessageText v-else :text="msg.text" />
            </div>
          </div>

          <div v-if="isLoading" class="flex justify-start">
            <div class="flex items-center gap-2.5 rounded-xl border border-line bg-canvas-alt px-4 py-3 text-xs text-ink-muted">
              <Loader2 class="h-4 w-4 animate-spin text-cyan-accent" />
              <span>Đang phân tích tình hình và soạn gợi ý…</span>
            </div>
          </div>
        </template>

        <!-- Error banner -->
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
        class="shrink-0 border-t border-line px-5 py-4"
        @submit.prevent="sendPrompt()"
      >
        <div class="flex items-end gap-3">
          <textarea
            v-model="draft"
            rows="2"
            maxlength="2000"
            placeholder="Hỏi cố vấn… (Enter để gửi, Shift+Enter xuống dòng)"
            class="max-h-36 min-h-[46px] flex-1 resize-y rounded-lg border border-line bg-canvas-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-cyan-accent focus:outline-none"
            @keydown="handleComposerKeydown"
          />
          <button
            type="submit"
            :disabled="!draft.trim() || isLoading"
            class="inline-flex h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-accent px-4 text-sm font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send class="h-4 w-4" />
            <span class="hidden sm:inline">Gửi</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Live context sidebar card -->
    <aside class="space-y-4 xl:col-span-4">
      <div class="rounded-xl border border-line bg-surface p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="font-display text-sm font-semibold text-ink">
              Ngữ cảnh gửi kèm
            </h3>
            <p class="mt-0.5 text-xs text-ink-faint">
              Cố vấn chỉ đọc bản tóm tắt này khi bạn bật tuỳ chọn.
            </p>
          </div>
        </div>

        <label class="mt-4 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink">
          <input v-model="includeContext" type="checkbox" class="wr-check" />
          <span>Đính kèm dữ liệu bảng hiện tại</span>
        </label>

        <dl
          class="mt-4 space-y-2.5 border-t border-line pt-4 text-xs transition-opacity"
          :class="includeContext ? 'opacity-100' : 'opacity-40'"
        >
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Giai đoạn</dt>
            <dd class="font-mono text-ink tabular-nums">
              Ngày {{ clampedDay }}/90 · {{ weekLabel }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Chỉ số rủi ro</dt>
            <dd class="font-mono font-semibold tabular-nums" :style="{ color: riskBand.color }">
              {{ riskScore }}/100 · {{ riskBand.label }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Việc P1 chưa xong</dt>
            <dd class="font-mono text-amber-soft tabular-nums">{{ openP1Count }} việc</dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Tổng việc hoàn thành</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ taskStats.done }}/{{ taskStats.total }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Bằng chứng đã ghi</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ state.proofs.length }} mục · {{ formatOneDecimal(proofHoursTotal) }}h/tuần
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Cột mốc kỹ năng</dt>
            <dd class="font-mono text-ink tabular-nums">{{ skillMilestonesDone }}/15</dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-ink-muted">Quỹ dự phòng</dt>
            <dd class="font-mono text-ink tabular-nums">
              {{ formatOneDecimal(fundMonths) }} tháng
            </dd>
          </div>
        </dl>

        <button
          type="button"
          :disabled="isLoading"
          class="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-accent/45 bg-cyan-accent/10 px-4 py-2.5 text-xs font-semibold text-cyan-soft transition-colors hover:bg-cyan-accent/18 disabled:cursor-not-allowed disabled:opacity-50"
          @click="
            includeContext = true;
            sendPrompt('Hãy chẩn đoán nhanh tình trạng hôm nay của mình dựa trên dữ liệu hiện tại: điểm yếu lớn nhất, rủi ro bỏ sót và 1 việc quan trọng nhất cần xong ngay.');
          "
        >
          <Sparkles class="h-3.5 w-3.5" />
          <span>Phân tích nhanh hôm nay</span>
        </button>
      </div>
    </aside>
  </div>
</template>
