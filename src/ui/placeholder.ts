import { escapeHtml, html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';

/** Écran provisoire pour les sections pas encore construites. */
export function createPlaceholderScreen(title: string, message: string, onBack: () => void): Screen {
  const el = html(`
    <section class="screen placeholder">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(message)}</p>
      <button type="button" class="button" data-focusable>Retour</button>
    </section>
  `);
  el.querySelector('button')!.addEventListener('click', onBack);
  return { el, focus: new FocusManager(el) };
}
