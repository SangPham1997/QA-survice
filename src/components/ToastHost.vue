<script setup lang="ts">
import { AlertTriangle, CheckCircle2, RotateCcw, XCircle } from 'lucide-vue-next';
import { usePriorityRoom } from '../composables/usePriorityRoom';

const { toasts, triggerUndo, dismissToast } = usePriorityRoom();
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-3.5 bottom-4 z-[70] flex flex-col gap-2.5 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]"
    aria-live="polite"
  >
    <TransitionGroup name="toast">
      <div
        v-for="item in toasts"
        :key="item.id"
        class="pointer-events-auto flex items-center gap-3 rounded-xl border border-line-strong bg-surface-elevated px-4 py-3 text-sm text-ink shadow-xl"
      >
        <AlertTriangle
          v-if="item.kind === 'warn'"
          class="h-4 w-4 shrink-0 text-amber-accent"
        />
        <XCircle
          v-else-if="item.kind === 'err'"
          class="h-4 w-4 shrink-0 text-coral-accent"
        />
        <RotateCcw
          v-else-if="item.undo"
          class="h-4 w-4 shrink-0 text-cyan-accent"
        />
        <CheckCircle2 v-else class="h-4 w-4 shrink-0 text-emerald-accent" />

        <span class="min-w-0 flex-1 leading-snug">{{ item.message }}</span>

        <button
          v-if="item.undo"
          type="button"
          class="shrink-0 whitespace-nowrap rounded-md border border-emerald-accent/50 px-2.5 py-1 text-xs font-semibold text-emerald-soft transition-colors hover:bg-emerald-accent/15"
          @click="triggerUndo(item)"
        >
          Hoàn tác
        </button>
        <button
          v-else
          type="button"
          class="shrink-0 text-xs text-ink-faint hover:text-ink"
          aria-label="Đóng thông báo"
          @click="dismissToast(item.id)"
        >
          Đóng
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
