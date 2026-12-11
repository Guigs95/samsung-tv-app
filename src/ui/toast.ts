import { html } from './dom';

let el: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Message court en bas de l'écran, masqué au bout de quelques secondes. */
export function toast(message: string, durationMs = 3500): void {
  if (!el) {
    el = html('<div class="toast" role="status"></div>');
    document.body.append(el);
  }
  el.textContent = message;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (el) el.hidden = true;
  }, durationMs);
}
