import type { Channel, Playlist } from '../iptv/m3u';
import { escapeHtml, html } from './dom';
import { channelLogo } from './channel-tile';
import { FocusManager } from './focus';
import type { Screen } from './screens';

/** Liste simple de la phase 3 ; la vraie interface (groupes, recherche, rendu virtualisé) arrive en phase 5. */
const MAX_ROWS = 300;

export function createChannelListScreen(playlist: Playlist, onSelect: (channel: Channel) => void): Screen {
  const shown = playlist.channels.slice(0, MAX_ROWS);
  let currentGroup: string | undefined;
  const rows = shown
    .map((channel) => {
      const header =
        channel.group !== currentGroup ? `<h2 class="group-title">${escapeHtml(channel.group)}</h2>` : '';
      currentGroup = channel.group;
      return `${header}
        <button type="button" class="row" data-focusable data-number="${channel.number}">
          <span class="row-number">${channel.number}</span>
          ${channelLogo(channel)}
          <span class="row-name">${escapeHtml(channel.name)}</span>
        </button>`;
    })
    .join('');

  const truncated = playlist.channels.length > MAX_ROWS
    ? `<p class="hint">${MAX_ROWS} premières chaînes sur ${playlist.channels.length}.</p>`
    : '';

  const el = html(`
    <section class="screen channel-list">
      <h1>Chaînes</h1>
      ${truncated}
      <div class="rows">${rows}</div>
    </section>
  `);

  el.addEventListener('click', (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-number]');
    if (!row) return;
    const channel = playlist.channels[Number(row.dataset.number) - 1];
    if (channel) onSelect(channel);
  });

  return { el, focus: new FocusManager(el) };
}
