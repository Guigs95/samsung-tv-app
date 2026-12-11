// Vue « catalogue » d'une playlist : groupes avec compteurs, favoris, recherche.
// Les index sont calculés une fois pour rester rapides avec des milliers de chaînes.
import type { Channel, Playlist } from './m3u';

export type GroupId = 'favorites' | 'all' | 'search' | `group:${string}`;

export interface GroupEntry {
  id: GroupId;
  label: string;
  count: number;
}

/** Minuscules sans accents, pour une recherche tolérante (« tele » trouve « Télé »). */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export class Catalog {
  private readonly byGroup = new Map<string, Channel[]>();
  private readonly searchKeys: string[];

  constructor(readonly playlist: Playlist) {
    for (const channel of playlist.channels) {
      let list = this.byGroup.get(channel.group);
      if (!list) this.byGroup.set(channel.group, (list = []));
      list.push(channel);
    }
    this.searchKeys = playlist.channels.map((c) => normalize(c.name));
  }

  get channels(): Channel[] {
    return this.playlist.channels;
  }

  favorites(favoriteUrls: ReadonlySet<string>): Channel[] {
    return this.channels.filter((c) => favoriteUrls.has(c.url));
  }

  /** Tous les mots de la requête doivent apparaître dans le nom. */
  search(query: string): Channel[] {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return this.channels.filter((_, i) => words.every((w) => this.searchKeys[i].includes(w)));
  }

  groups(favoriteUrls: ReadonlySet<string>, query = ''): GroupEntry[] {
    const entries: GroupEntry[] = [];
    if (query.trim()) {
      entries.push({ id: 'search', label: `Recherche « ${query.trim()} »`, count: this.search(query).length });
    }
    entries.push(
      { id: 'favorites', label: 'Favoris', count: this.favorites(favoriteUrls).length },
      { id: 'all', label: 'Toutes les chaînes', count: this.channels.length },
    );
    for (const group of this.playlist.groups) {
      entries.push({ id: `group:${group}`, label: group, count: this.byGroup.get(group)?.length ?? 0 });
    }
    return entries;
  }

  channelsOf(id: GroupId, favoriteUrls: ReadonlySet<string>, query = ''): Channel[] {
    if (id === 'favorites') return this.favorites(favoriteUrls);
    if (id === 'all') return this.channels;
    if (id === 'search') return this.search(query);
    return this.byGroup.get(id.slice('group:'.length)) ?? [];
  }
}
