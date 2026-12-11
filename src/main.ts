import './styles.css';
import { refreshGuide, restoreGuide } from './epg/service';
import { getGuide } from './epg/state';
import { Catalog } from './iptv/catalog';
import { errorMessage, loadPlaylist } from './iptv/loader';
import type { Channel, Playlist } from './iptv/m3u';
import {
  getCachedPlaylist, getEpgUrl, getLastChannel, getPlaylistUrl, getResumeOnStart, setLastChannel,
} from './iptv/store';
import { exitApp, onKey, registerTvKeys } from './platform/keys';
import { installLogoFallback } from './ui/channel-tile';
import { createChannelsScreen } from './ui/channels-screen';
import { ExitDialog } from './ui/exit-dialog';
import { createHomeScreen, type Section } from './ui/home';
import { createPlayerScreen } from './ui/player-screen';
import { ScreenStack } from './ui/screens';
import { createSettingsScreen } from './ui/settings';
import { toast } from './ui/toast';

const app = document.querySelector<HTMLDivElement>('#app')!;
const exitDialog = new ExitDialog(exitApp);
const screens = new ScreenStack(app, () => exitDialog.open());

let playlist: Playlist | undefined = getCachedPlaylist()?.playlist;
let catalog: Catalog | undefined = playlist ? new Catalog(playlist) : undefined;

function setPlaylist(next: Playlist): void {
  playlist = next;
  catalog = new Catalog(next);
  home.setPlaylist(next);
  // Nouvelle playlist : le guide doit être refait pour ses chaînes.
  updateGuideInBackground(true);
}

/** Adresse du guide : celle des Réglages, sinon celle déclarée dans l'en-tête de la playlist. */
function guideUrl(): string | undefined {
  return getEpgUrl() ?? playlist?.epgUrl;
}

/** Charge le guide sans déranger l'utilisateur : en cas d'échec, l'app fonctionne sans. */
function updateGuideInBackground(force: boolean): void {
  const url = guideUrl();
  if (!url || !playlist) return;
  const fresh = !force && restoreGuide(url);
  if (fresh) return;
  refreshGuide(url, playlist.channels).catch((error) => console.warn('Guide des programmes :', error));
}

/** Lance la lecture ; le zapping parcourt `channels` (un groupe, les favoris, une recherche…). */
function play(channels: Channel[], index: number): void {
  if (channels.length === 0) return;
  screens.push(
    createPlayerScreen({
      channels,
      startIndex: index,
      onClose: () => screens.pop(),
      onChannelOpened: (opened) => setLastChannel(opened.url),
    }),
  );
}

function openSettings(): void {
  screens.push(
    createSettingsScreen({
      url: getPlaylistUrl(),
      playlist,
      onLoaded: setPlaylist,
      epgUrl: getEpgUrl(),
      guide: getGuide(),
      onLoadGuide: (url) => refreshGuide(url, playlist?.channels ?? []),
    }),
  );
}

function openSection(section: Section): void {
  if (section === 'settings' || !catalog) {
    openSettings();
    return;
  }
  screens.push(
    createChannelsScreen({
      catalog,
      initialGroup: section === 'favorites' ? 'favorites' : 'all',
      onPlay: play,
    }),
  );
}

const home = createHomeScreen({ onOpenSection: openSection, onSelectChannel: play });
home.setPlaylist(playlist);

registerTvKeys();
installLogoFallback();
screens.push(home);
hideSplash();
watchNetwork();

function hideSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.classList.add('is-hidden');
  setTimeout(() => splash.remove(), 400);
}

/** Prévient quand la TV perd ou retrouve le réseau : sans lui, ni playlist, ni guide, ni flux. */
function watchNetwork(): void {
  window.addEventListener('offline', () => toast('Connexion réseau perdue.', 6000));
  window.addEventListener('online', () => toast('Connexion réseau rétablie.'));
}

onKey((key) => {
  if (exitDialog.handleKey(key)) return;
  screens.handleKey(key);
});

function resumeLastChannel(): void {
  if (!playlist || !getResumeOnStart()) return;
  const last = getLastChannel();
  const index = playlist.channels.findIndex((c) => c.url === last);
  if (index >= 0) play(playlist.channels, index);
}

// Une URL est connue mais rien en cache (playlist trop grosse) : on la recharge au démarrage.
const savedUrl = getPlaylistUrl();
if (!playlist && savedUrl) {
  loadPlaylist(savedUrl)
    .then(({ playlist: loaded }) => {
      setPlaylist(loaded);
      resumeLastChannel();
    })
    .catch((error) => toast(errorMessage(error)));
} else {
  updateGuideInBackground(false);
  resumeLastChannel();
}
