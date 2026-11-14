/**
 * Makes the hosted site playable offline after the first visit: registers the service worker (public/sw.js) and,
 * when the connection is good and data saver is off, quietly downloads the files the game uses (list in
 * warm.json, written at build time). Does nothing in development, on file:// or on a metered connection.
 */
type Connection = { saveData?: boolean; effectiveType?: string };

const FLAG = 'evac.warm.v1';

export function registerOfflineCache(): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 4000));
        idle(() => void warm());
      })
      .catch(() => undefined);
  });
}

async function warm(): Promise<void> {
  try {
    const c = (navigator as unknown as { connection?: Connection }).connection;
    if (c?.saveData || /(^|-)[23]g$/.test(c?.effectiveType ?? '')) return;
    if (!navigator.onLine || localStorage.getItem(FLAG) === 'done') return;
    const res = await fetch(`${import.meta.env.BASE_URL}warm.json`);
    if (!res.ok) return;
    const { files } = (await res.json()) as { files: string[] };
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const f = files[next++]!;
        try {
          await fetch(`${import.meta.env.BASE_URL}${f}`);
        } catch {
          return; // connection dropped: try again on the next visit
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (next >= files.length) localStorage.setItem(FLAG, 'done');
  } catch {
    /* best effort */
  }
}
