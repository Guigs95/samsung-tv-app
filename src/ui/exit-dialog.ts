import type { Key } from '../platform/keys';
import { html } from './dom';
import { FocusManager } from './focus';
import { handleFocusKey } from './screens';

/**
 * Boîte « Quitter l'application ? ». Tant qu'elle est ouverte, elle capte toutes les touches.
 * Retour ou « Annuler » la ferment ; « Quitter » appelle `onConfirm`.
 */
export class ExitDialog {
  private el: HTMLElement | null = null;
  private focus: FocusManager | null = null;

  constructor(private readonly onConfirm: () => void) {}

  get isOpen(): boolean {
    return this.el !== null;
  }

  open(): void {
    if (this.el) return;
    this.el = html(`
      <div class="dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="exit-title">
        <div class="dialog">
          <h2 id="exit-title">Quitter l'application ?</h2>
          <div class="dialog-actions">
            <button type="button" data-focusable data-action="cancel">Annuler</button>
            <button type="button" data-focusable data-action="exit">Quitter</button>
          </div>
        </div>
      </div>
    `);
    this.el.addEventListener('click', (event) => {
      const action = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'cancel') this.close();
      if (action === 'exit') {
        this.close();
        this.onConfirm();
      }
    });
    document.body.append(this.el);
    this.focus = new FocusManager(this.el);
    this.focus.restore(); // « Annuler » par défaut : évite de quitter par erreur
  }

  close(): void {
    this.el?.remove();
    this.el = null;
    this.focus = null;
  }

  /** Renvoie true si la touche a été consommée par la boîte. */
  handleKey(key: Key): boolean {
    if (!this.focus) return false;
    if (key === 'Back') this.close();
    else handleFocusKey(this.focus, key);
    return true;
  }
}
