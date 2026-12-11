import type { Channel, Playlist } from '../iptv/m3u';
import { getFavorites } from '../iptv/store';
import { channelLogo } from './channel-tile';
import { escapeHtml, html } from './dom';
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
  /** `channels` : la liste dans laquelle on zappera ensuite. */
  onSelectChannel(channels: Channel[], index: number): void;
}

/** Accueil : menu, puis les favoris (ou à défaut les premières chaînes) en tuiles. */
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
  let playlist: Playlist | undefined;
  let tiles: Channel[] = [];
  /** Clé du contenu affiché : on ne redessine (et ne perd le focus) que s'il change. */
  let renderedKey = '';

  function render(): void {
    if (!playlist) {
      if (renderedKey === 'empty') return;
      renderedKey = 'empty';
      tiles = [];
      body.innerHTML = `
        <div class="empty">
          <p>Aucune playlist chargée.</p>
          <button type="button" class="button" data-focusable data-section="settings">Ajouter une playlist</button>
        </div>`;
      summary.textContent = '';
      return;
    }

    const favorites = getFavorites();
    const favoriteChannels = playlist.channels.filter((c) => favorites.has(c.url));
    const showFavorites = favoriteChannels.length > 0;
    const list = showFavorites ? favoriteChannels : playlist.channels;
    const key = `${playlist.channels.length}|${showFavorites}|${list.slice(0, HOME_TILES).map((c) => c.url).join('|')}`;
    if (key === renderedKey) return;
    renderedKey = key;
    tiles = list;

    body.innerHTML = `
      <h2 class="section-title">${showFavorites ? 'Vos favoris' : 'Chaînes'}</h2>
      <div class="grid">${list
        .slice(0, HOME_TILES)
        .map(
          (c, i) => `<button type="button" class="tile" data-focusable data-index="${i}">
            ${channelLogo(c)}<span class="tile-name">${escapeHtml(c.name)}</span>
          </button>`,
        )
        .join('')}</div>`;
    summary.textContent = describePlaylist(playlist);
  }

  el.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-section], [data-index]');
    if (!target) return;
    if (target.dataset.section) onOpenSection(target.dataset.section as Section);
    if (target.dataset.index) onSelectChannel(tiles, Number(target.dataset.index));
  });

  render();
  return {
    el,
    focus: new FocusManager(el),
    onShow: render, // les favoris ont pu changer depuis un autre écran
    setPlaylist(next) {
      playlist = next;
      render();
    },
  };
}
