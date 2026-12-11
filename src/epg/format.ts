import type { Programme } from './xmltv';

const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function formatTime(ms: number): string {
  return TIME.format(ms);
}

/** « 14:00 – 15:30 » */
export function formatRange(programme: Programme): string {
  return `${formatTime(programme.start)} – ${formatTime(programme.stop)}`;
}

/** Avancement du programme, entre 0 et 1. */
export function progress(programme: Programme, now = Date.now()): number {
  const length = programme.stop - programme.start;
  if (length <= 0) return 0;
  return Math.min(1, Math.max(0, (now - programme.start) / length));
}
