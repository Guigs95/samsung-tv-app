import type { Key } from '../platform/keys';
import { html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';

export type Section = 'channels' | 'favorites' | 'settings';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'channels', label: 'Chaînes' },
  { id: 'favorites', label: 'Favoris' },
  { id: 'settings', label: 'Réglages' },
];

/** Grille de test de la phase 2, remplacée par la vraie liste en phase 5. */
const TEST_TILES = 12;

/** Écran d'accueil : menu en haut, grille de chaînes de test dessous. */
export function createHomeScreen(onOpenSection: (section: Section) => void, onTv: boolean): Screen {
  const tiles = Array.from({ length: TEST_TILES }, (_, i) => i + 1)
    .map((n) => `<button type="button" class="tile" data-focusable data-tile="${n}">Chaîne ${n}</button>`)
    .join('');

  const el = html(`
    <section class="screen home">
      <header class="home-header">
        <h1>IPTV Player</h1>
        <nav class="menu">
          ${SECTIONS.map((s) => `<button type="button" class="button" data-focusable data-section="${s.id}">${s.label}</button>`).join('')}
        </nav>
      </header>
      <div class="grid">${tiles}</div>
      <footer class="status">
        <span>${onTv ? 'TV Samsung' : 'Navigateur : flèches, Entrée, Échap = Retour'}</span>
        <span>Dernière touche : <strong data-last-key>—</strong></span>
      </footer>
    </section>
  `);

  const lastKey = el.querySelector<HTMLElement>('[data-last-key]')!;

  el.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-section], [data-tile]');
    if (!target) return;
    if (target.dataset.section) onOpenSection(target.dataset.section as Section);
    if (target.dataset.tile) lastKey.textContent = `OK sur la chaîne ${target.dataset.tile}`;
  });

  return {
    el,
    focus: new FocusManager(el),
    onKey(key: Key) {
      if (key !== 'Enter') lastKey.textContent = key;
      return false; // laisse la pile gérer flèches, OK et Retour
    },
  };
}
