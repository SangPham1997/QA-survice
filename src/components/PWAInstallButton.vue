<script setup lang="ts">
import { ref } from 'vue';
import { Smartphone, Download, Share, PlusSquare, X } from 'lucide-vue-next';
import { usePWAInstall } from '../composables/usePWAInstall';

const { isInstallable, isInstalled, showIOSGuideOption, install } = usePWAInstall();
const iosGuideOpen = ref(false);
const installing = ref(false);

async function handleInstallClick() {
  if (isInstallable.value) {
    installing.value = true;
    try {
      await install();
    } finally {
      installing.value = false;
    }
    return;
  }
  if (showIOSGuideOption.value) {
    iosGuideOpen.value = true;
  }
}
</script>

<template>
  <div v-if="!isInstalled && (isInstallable || showIOSGuideOption)" class="border-t border-line px-4 py-3.5">
    <button
      type="button"
      :disabled="installing"
      class="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-emerald-accent/45 bg-emerald-accent/10 px-3 py-2 text-xs font-semibold text-emerald-soft transition-colors hover:bg-emerald-accent/18 disabled:cursor-not-allowed disabled:opacity-50"
      @click="handleInstallClick"
    >
      <Download v-if="isInstallable" class="h-3.5 w-3.5 shrink-0" />
      <Smartphone v-else class="h-3.5 w-3.5 shrink-0" />
      <span>{{ isInstallable ? 'Cài đặt ứng dụng' : 'Ghim lên màn hình chính' }}</span>
    </button>
    <p class="mt-1.5 text-[11px] leading-snug text-ink-faint">
      {{ isInstallable ? 'Mở toàn màn hình như ứng dụng trên điện thoại.' : 'Hướng dẫn thêm Priority Room trên iPhone / iPad.' }}
    </p>

    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="iosGuideOpen"
          class="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-4 backdrop-blur-[2px] sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          @click.self="iosGuideOpen = false"
        >
          <div class="w-full max-w-sm rounded-2xl border border-line-strong bg-surface p-5 shadow-2xl">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="Priority Room"
                  class="h-10 w-10 shrink-0 rounded-xl border border-line"
                />
                <div>
                  <h2 id="ios-install-title" class="font-display text-sm font-semibold text-ink">
                    Cài đặt Priority Room
                  </h2>
                  <p class="text-xs text-ink-muted">Safari trên iPhone / iPad</p>
                </div>
              </div>
              <button
                type="button"
                class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                aria-label="Đóng hướng dẫn"
                @click="iosGuideOpen = false"
              >
                <X class="h-4 w-4" />
              </button>
            </div>

            <ol class="mt-4 space-y-3 text-xs leading-relaxed text-ink-muted">
              <li class="flex items-start gap-3 rounded-xl border border-line bg-canvas-alt p-3">
                <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-accent/15 text-cyan-soft">
                  <Share class="h-4 w-4" />
                </span>
                <span>
                  Bấm nút <strong class="font-semibold text-ink">Chia sẻ</strong> ở thanh công cụ trình duyệt Safari.
                </span>
              </li>
              <li class="flex items-start gap-3 rounded-xl border border-line bg-canvas-alt p-3">
                <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-accent/15 text-emerald-soft">
                  <PlusSquare class="h-4 w-4" />
                </span>
                <span>
                  Cuộn xuống chọn <strong class="font-semibold text-ink">Thêm vào Màn hình chính</strong>, sau đó bấm <strong class="font-semibold text-ink">Thêm</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              class="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-emerald-accent px-3 py-2 text-xs font-semibold text-[#06121F] transition-colors hover:bg-emerald-soft"
              @click="iosGuideOpen = false"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
