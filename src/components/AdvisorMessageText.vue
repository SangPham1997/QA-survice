<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  text: string;
}>();

interface InlineSegment {
  kind: 'text' | 'bold' | 'code';
  value: string;
}

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; segments: InlineSegment[] }
  | { kind: 'list'; items: InlineSegment[][] };

function parseInline(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ kind: 'code', value: token.slice(1, -1) });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

const blocks = computed<Block[]>(() => {
  const lines = props.text.split(/\r?\n/);
  const result: Block[] = [];
  let currentList: InlineSegment[][] = [];

  const flushList = () => {
    if (currentList.length) {
      result.push({ kind: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (/^#{1,3}\s+/.test(line)) {
      flushList();
      result.push({
        kind: 'heading',
        text: line.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, ''),
      });
      continue;
    }

    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const content = line.replace(/^([-*•]|\d+\.)\s+/, '');
      currentList.push(parseInline(content));
      continue;
    }

    flushList();
    result.push({ kind: 'paragraph', segments: parseInline(line) });
  }

  flushList();
  return result;
});
</script>

<template>
  <div class="space-y-2.5 break-words text-sm leading-relaxed">
    <template v-for="(block, bIdx) in blocks" :key="bIdx">
      <h4 v-if="block.kind === 'heading'" class="pt-1 font-display text-[13.5px] font-semibold text-ink">
        {{ block.text }}
      </h4>

      <p v-else-if="block.kind === 'paragraph'">
        <template v-for="(seg, sIdx) in block.segments" :key="sIdx">
          <strong v-if="seg.kind === 'bold'" class="font-semibold text-ink">{{ seg.value }}</strong>
          <code
            v-else-if="seg.kind === 'code'"
            class="break-all rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-cyan-soft sm:break-words"
          >{{ seg.value }}</code>
          <template v-else>{{ seg.value }}</template>
        </template>
      </p>

      <ul v-else class="space-y-1.5 pl-4">
        <li
          v-for="(item, iIdx) in block.items"
          :key="iIdx"
          class="list-disc marker:text-emerald-accent/80"
        >
          <template v-for="(seg, sIdx) in item" :key="sIdx">
            <strong v-if="seg.kind === 'bold'" class="font-semibold text-ink">{{ seg.value }}</strong>
            <code
              v-else-if="seg.kind === 'code'"
              class="break-all rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-cyan-soft sm:break-words"
            >{{ seg.value }}</code>
            <template v-else>{{ seg.value }}</template>
          </template>
        </li>
      </ul>
    </template>
  </div>
</template>
