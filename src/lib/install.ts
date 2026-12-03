import { createSignal } from 'solid-js';

interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }>; }

const [deferred, setDeferred] = createSignal<BIPEvent | null>(null);
const [installed, setInstalled] = createSignal(
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true)
);

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setDeferred(e as BIPEvent);
  });
  window.addEventListener('appinstalled', () => { setDeferred(null); setInstalled(true); });
}

export const canPromptInstall = () => deferred() !== null;
export const isInstalled = installed;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export async function promptInstall(): Promise<boolean> {
  const d = deferred();
  if (!d) return false;
  await d.prompt();
  const choice = await d.userChoice;
  if (choice.outcome === 'accepted') { setDeferred(null); return true; }
  return false;
}
