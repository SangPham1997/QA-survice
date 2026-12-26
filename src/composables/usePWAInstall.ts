import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
const isInstalled = ref(false);
const isIOS = ref(false);
const isOnline = ref(true);

let activeConsumers = 0;
let mediaQuery: MediaQueryList | null = null;

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayModeStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return displayModeStandalone || iosStandalone;
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isAppleMobile = /iphone|ipad|ipod/i.test(ua);
  const isIPadOS = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadOS;
}

function handleBeforeInstallPrompt(event: Event) {
  event.preventDefault();
  deferredPrompt.value = event as BeforeInstallPromptEvent;
}

function handleAppInstalled() {
  deferredPrompt.value = null;
  isInstalled.value = true;
}

function handleDisplayModeChange(event: MediaQueryListEvent) {
  if (event.matches) {
    deferredPrompt.value = null;
    isInstalled.value = true;
  } else {
    isInstalled.value = detectStandalone();
  }
}

function handleOnline() {
  isOnline.value = true;
}

function handleOffline() {
  isOnline.value = false;
}

function attachListeners() {
  if (typeof window === 'undefined') return;
  isInstalled.value = detectStandalone();
  isIOS.value = detectIOS();
  isOnline.value = window.navigator.onLine;

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  if (window.matchMedia) {
    mediaQuery = window.matchMedia('(display-mode: standalone)');
    mediaQuery.addEventListener?.('change', handleDisplayModeChange);
  }
}

function detachListeners() {
  if (typeof window === 'undefined') return;
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.removeEventListener('appinstalled', handleAppInstalled);
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
  mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
  mediaQuery = null;
}

export function usePWAInstall() {
  onMounted(() => {
    activeConsumers += 1;
    if (activeConsumers === 1) {
      attachListeners();
    }
  });

  onBeforeUnmount(() => {
    activeConsumers = Math.max(0, activeConsumers - 1);
    if (activeConsumers === 0) {
      detachListeners();
    }
  });

  const isInstallable = computed(() => Boolean(deferredPrompt.value) && !isInstalled.value);
  const showIOSGuideOption = computed(() => isIOS.value && !isInstalled.value && !deferredPrompt.value);

  async function install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!deferredPrompt.value) return 'unavailable';
    const promptEvent = deferredPrompt.value;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredPrompt.value = null;
    if (outcome === 'accepted') {
      isInstalled.value = true;
    }
    return outcome;
  }

  return {
    isInstallable,
    isInstalled,
    isIOS,
    showIOSGuideOption,
    isOnline,
    install,
  };
}
