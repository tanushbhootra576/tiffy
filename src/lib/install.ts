import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();

function announce(available: boolean) {
  listeners.forEach((fn) => fn(available));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    announce(true);
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    announce(false);
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || iosStandalone;
}

/** True when the browser has offered an install prompt (Chromium) and the app is not installed yet. */
export function useInstallPrompt() {
  const [available, setAvailable] = useState(() => Boolean(deferredPrompt) && !isStandalone());

  useEffect(() => {
    listeners.add(setAvailable);
    return () => {
      listeners.delete(setAvailable);
    };
  }, []);

  async function install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    const prompt = deferredPrompt;
    if (!prompt) return 'unavailable';
    deferredPrompt = null;
    announce(false);
    await prompt.prompt();
    const choice = await prompt.userChoice;
    return choice.outcome;
  }

  return { available, install };
}
