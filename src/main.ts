import './styles.css';
import { errorMessage, loadPlaylist } from './iptv/loader';
import type { Channel, Playlist } from './iptv/m3u';
import { getCachedPlaylist, getPlaylistUrl, setLastChannel } from './iptv/store';
import { exitApp, onKey, registerTvKeys } from './platform/keys';
import { createChannelListScreen } from './ui/channel-list';
import { installLogoFallback } from './ui/channel-tile';
import { ExitDialog } from './ui/exit-dialog';
import { createHomeScreen, type Section } from './ui/home';
import { createPlaceholderScreen } from './ui/placeholder';
import { createPlayerScreen } from './ui/player-screen';
import { ScreenStack } from './ui/screens';
import { createSettingsScreen } from './ui/settings';
import { toast } from './ui/toast';

const app = document.querySelector<HTMLDivElement>('#app')!;
const exitDialog = new ExitDialog(exitApp);
const screens = new ScreenStack(app, () => exitDialog.open());

let playlist: Playlist | undefined = getCachedPlaylist()?.playlist;

function setPlaylist(next: Playlist): void {
  playlist = next;
  home.setPlaylist(next);
}

function selectChannel(channel: Channel): void {
  if (!playlist) return;
  screens.push(
    createPlayerScreen({
      channels: playlist.channels,
      startIndex: channel.number - 1,
      onClose: () => screens.pop(),
      onChannelOpened: (opened) => setLastChannel(opened.url),
    }),
  );
}

function openSettings(): void {
  screens.push(createSettingsScreen({ url: getPlaylistUrl(), playlist, onLoaded: setPlaylist }));
}

function openSection(section: Section): void {
  switch (section) {
    case 'settings':
      openSettings();
      break;
    case 'channels':
      if (playlist) screens.push(createChannelListScreen(playlist, selectChannel));
      else openSettings();
      break;
    case 'favorites':
      screens.push(createPlaceholderScreen('Favoris', 'Les favoris arrivent en phase 5.', () => screens.pop()));
      break;
  }
}

const home = createHomeScreen({ onOpenSection: openSection, onSelectChannel: selectChannel });
home.setPlaylist(playlist);

registerTvKeys();
installLogoFallback();
screens.push(home);

onKey((key) => {
  if (exitDialog.handleKey(key)) return;
  screens.handleKey(key);
});

// Une URL est connue mais rien en cache (playlist trop grosse) : on la recharge au démarrage.
const savedUrl = getPlaylistUrl();
if (!playlist && savedUrl) {
  loadPlaylist(savedUrl)
    .then(({ playlist: loaded }) => setPlaylist(loaded))
    .catch((error) => toast(errorMessage(error)));
}
