import { formatTime } from '../epg/format';
import { getGuide, onGuideChange } from '../epg/state';
import { Catalog, type GroupEntry, type GroupId } from '../iptv/catalog';
import type { Channel } from '../iptv/m3u';
import { getFavorites, toggleFavorite } from '../iptv/store';
import type { Key } from '../platform/keys';
import { channelLogo } from './channel-tile';
import { escapeHtml, html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';
import { toast } from './toast';
import { VirtualList } from './virtual-list';

// Écran Chaînes : colonne des groupes à gauche, chaînes du groupe à droite, recherche en haut.
// Les deux colonnes sont des listes virtualisées pilotées par index (pas par la navigation spatiale).

const LIST_HEIGHT = 760;
const GROUP_ROW = 96;
const CHANNEL_ROW = 108;
const SEARCH_DELAY_MS = 250;

type Area = 'search' | 'groups' | 'channels';

interface ChannelsScreenOptions {
  catalog: Catalog;
  initialGroup?: GroupId;
  onPlay(channels: Channel[], index: number): void;
}

function emptyText(id: GroupId): string {
  if (id === 'favorites') return 'Aucun favori. Appuyez sur la touche rouge sur une chaîne pour l\'ajouter.';
  if (id === 'search') return 'Aucune chaîne ne correspond à la recherche.';
  return 'Ce groupe est vide.';
}

export function createChannelsScreen({ catalog, initialGroup = 'all', onPlay }: ChannelsScreenOptions): Screen {
  const el = html(`
    <section class="screen channels-screen">
      <header class="channels-header">
        <h1>Chaînes</h1>
        <input class="input search-input" type="search" placeholder="Rechercher une chaîne"
               autocomplete="off" spellcheck="false" />
      </header>
      <div class="channels-body">
        <div class="column groups-column" data-groups></div>
        <div class="column channels-column" data-channels></div>
      </div>
      <p class="hint">OK : regarder · Rouge : favori · ▲ en haut des groupes : recherche</p>
    </section>
  `);

  const search = el.querySelector<HTMLInputElement>('.search-input')!;
  let favorites = getFavorites();
  let query = '';
  let groups: GroupEntry[] = [];
  let channels: Channel[] = [];
  let area: Area = 'groups';
  let searchTimer: ReturnType<typeof setTimeout> | undefined;

  const groupList = new VirtualList({
    itemHeight: GROUP_ROW,
    viewportHeight: LIST_HEIGHT,
    renderItem(index) {
      const group = groups[index];
      return html(`<div class="vrow group-row"><span class="group-label">${escapeHtml(group.label)}</span>
        <span class="group-count">${group.count}</span></div>`);
    },
  });

  const channelList = new VirtualList({
    itemHeight: CHANNEL_ROW,
    viewportHeight: LIST_HEIGHT,
    renderItem(index) {
      const channel = channels[index];
      const star = favorites.has(channel.url) ? '<span class="favorite-star" aria-label="Favori">★</span>' : '';
      const current = getGuide()?.nowNext(channel).current;
      const programme = current
        ? `<span class="row-programme">${formatTime(current.start)} · ${escapeHtml(current.title)}</span>`
        : '';
      return html(`<div class="vrow channel-row">
        <span class="row-number">${channel.number}</span>
        ${channelLogo(channel)}
        <span class="row-text"><span class="row-name">${escapeHtml(channel.name)}</span>${programme}</span>${star}
      </div>`);
    },
  });

  el.querySelector('[data-groups]')!.append(groupList.el);
  el.querySelector('[data-channels]')!.append(channelList.el);

  const currentGroup = (): GroupId => groups[groupList.selected]?.id ?? 'all';

  function loadChannels(selected = 0): void {
    const id = currentGroup();
    channels = catalog.channelsOf(id, favorites, query);
    channelList.reset(channels.length, selected, emptyText(id));
  }

  function loadGroups(selectId: GroupId): void {
    groups = catalog.groups(favorites, query);
    const index = Math.max(0, groups.findIndex((g) => g.id === selectId));
    groupList.reset(groups.length, index);
    loadChannels();
  }

  function setArea(next: Area): void {
    if (next === 'channels' && channels.length === 0) return;
    area = next;
    search.classList.toggle('is-focused', next === 'search');
    groupList.setActive(next === 'groups');
    channelList.setActive(next === 'channels');
  }

  function applySearch(): void {
    query = search.value.trim();
    loadGroups(query ? 'search' : 'all');
  }

  function toggleFavoriteAt(index: number): void {
    const channel = channels[index];
    if (!channel) return;
    const added = toggleFavorite(channel.url);
    favorites = getFavorites();
    toast(added ? `${channel.name} ajoutée aux favoris.` : `${channel.name} retirée des favoris.`);
    // Met à jour les compteurs ; dans « Favoris », la chaîne retirée disparaît de la liste.
    const id = currentGroup();
    groups = catalog.groups(favorites, query);
    groupList.refresh();
    if (id === 'favorites') {
      loadChannels(index);
      if (channels.length === 0) setArea('groups');
    } else {
      channelList.refresh();
    }
  }

  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applySearch, SEARCH_DELAY_MS);
  });

  function handleSearchKey(key: Key): boolean {
    const editing = document.activeElement === search;
    switch (key) {
      case 'Enter':
        if (!editing) {
          search.focus(); // ouvre le clavier virtuel sur la TV
          return true;
        }
        search.blur();
        clearTimeout(searchTimer);
        applySearch();
        setArea(channels.length > 0 ? 'channels' : 'groups');
        return true;
      case 'Back':
        if (!editing) return false; // Retour quitte l'écran
        search.blur();
        return true;
      case 'Down':
        search.blur();
        setArea('groups');
        return true;
      default:
        return true;
    }
  }

  function handleGroupKey(key: Key): boolean {
    switch (key) {
      case 'Up':
        if (groupList.selected === 0) setArea('search');
        else if (groupList.move(-1)) loadChannels();
        return true;
      case 'Down':
        if (groupList.move(1)) loadChannels();
        return true;
      case 'ChannelUp':
        if (groupList.move(-groupList.pageSize)) loadChannels();
        return true;
      case 'ChannelDown':
        if (groupList.move(groupList.pageSize)) loadChannels();
        return true;
      case 'Right':
      case 'Enter':
        setArea('channels');
        return true;
      case 'Left':
        return true;
      default:
        return false;
    }
  }

  function handleChannelKey(key: Key): boolean {
    switch (key) {
      case 'Up':
        channelList.move(-1);
        return true;
      case 'Down':
        channelList.move(1);
        return true;
      case 'ChannelUp':
        channelList.move(-channelList.pageSize);
        return true;
      case 'ChannelDown':
        channelList.move(channelList.pageSize);
        return true;
      case 'Left':
        setArea('groups');
        return true;
      case 'Right':
        return true;
      case 'Enter':
        onPlay(channels, channelList.selected);
        return true;
      case 'Red':
        toggleFavoriteAt(channelList.selected);
        return true;
      default:
        return false;
    }
  }

  // Le guide arrive souvent après l'ouverture de l'écran : on redessine les lignes visibles.
  const stopGuideUpdates = onGuideChange(() => channelList.refresh());

  loadGroups(initialGroup);
  setArea(initialGroup === 'favorites' && channels.length > 0 ? 'channels' : 'groups');

  return {
    el,
    focus: new FocusManager(el),
    onKey(key: Key) {
      if (area === 'search') return handleSearchKey(key);
      if (area === 'groups') return handleGroupKey(key);
      return handleChannelKey(key);
    },
    onShow() {
      // Les programmes en cours ont pu changer pendant la lecture.
      channelList.refresh();
      // Les favoris ont pu changer pendant la lecture (touche rouge).
      const latest = getFavorites();
      if ([...latest].join('\n') === [...favorites].join('\n')) return;
      favorites = latest;
      const selected = channelList.selected;
      groups = catalog.groups(favorites, query);
      groupList.refresh();
      if (currentGroup() === 'favorites') loadChannels(selected);
      else channelList.refresh();
      if (area === 'channels' && channels.length === 0) setArea('groups');
    },
    dispose() {
      stopGuideUpdates();
      clearTimeout(searchTimer);
      search.blur();
    },
  };
}
