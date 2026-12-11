import type { Channel, Playlist } from '../iptv/m3u';
import { escapeHtml, html } from './dom';
import { channelLogo } from './channel-tile';
import { FocusManager } from './focus';
import type { Screen } from './screens';
import { describePlaylist } from './settings';

export type Section = 'channels' | 'favorites' | 'settings';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'channels', label: 'Chaînes' },
  { id: 'favorites', label: 'Favoris' },
  { id: 'settings', label: 'Réglages' },
];

/** Nombre de chaînes en raccourci sur l'accueil. */
const HOME_TILES = 12;

export interface HomeScreen extends Screen {
  setPlaylist(playlist: Playlist | undefined): void;
}

interface HomeOptions {
  onOpenSection(section: Section): void;
  onSelectChannel(channel: Channel): void;
}

export function createHomeScreen({ onOpenSection, onSelectChannel }: HomeOptions): HomeScreen {
  const el = html(`
    <section class="screen home">
      <header class="home-header">
        <h1>IPTV Player</h1>
        <nav class="menu">
          ${SECTIONS.map((s) => `<button type="button" class="button" data-focusable data-section="${s.id}">${s.label}</button>`).join('')}
        </nav>
      </header>
      <div class="home-body" data-body></div>
      <footer class="status" data-summary></footer>
    </section>
  `);

  const body = el.querySelector<HTMLElement>('[data-body]')!;
  const summary = el.querySelector<HTMLElement>('[data-summary]')!;
  let channels: Channel[] = [];

  function setPlaylist(playlist: Playlist | undefined): void {
    channels = playlist?.channels ?? [];
    if (!playlist) {
      body.innerHTML = `
        <div class="empty">
          <p>Aucune playlist chargée.</p>
          <button type="button" class="button" data-focusable data-section="settings">Ajouter une playlist</button>
        </div>`;
      summary.textContent = '';
      return;
    }
    body.innerHTML = `<div class="grid">${channels
      .slice(0, HOME_TILES)
      .map(
        (c) => `<button type="button" class="tile" data-focusable data-number="${c.number}">
          ${channelLogo(c)}<span class="tile-name">${escapeHtml(c.name)}</span>
        </button>`,
      )
      .join('')}</div>`;
    summary.textContent = describePlaylist(playlist);
  }

  el.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-section], [data-number]');
    if (!target) return;
    if (target.dataset.section) onOpenSection(target.dataset.section as Section);
    const channel = target.dataset.number ? channels[Number(target.dataset.number) - 1] : undefined;
    if (channel) onSelectChannel(channel);
  });

  setPlaylist(undefined);
  return { el, focus: new FocusManager(el), setPlaylist };
}
