// Guide courant, partagé entre les écrans ; ils s'abonnent pour se redessiner quand il change.
import type { Guide } from './guide';

let current: Guide | undefined;
const listeners = new Set<() => void>();

export function getGuide(): Guide | undefined {
  return current;
}

export function setGuide(guide: Guide | undefined): void {
  current = guide;
  for (const listener of listeners) listener();
}

export function onGuideChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
