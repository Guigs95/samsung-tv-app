// Guide des programmes en mémoire : programmes par chaîne, triés, avec « en cours / à suivre ».
import { normalize } from '../iptv/catalog';
import type { Channel } from '../iptv/m3u';
import type { Programme, XmltvChannel } from './xmltv';

/** Clé de rapprochement par nom : « Démo 1 HD » et « demo 1 » donnent la même clé. */
export function channelNameKey(name: string): string {
  return normalize(name)
    .replace(/\b(uhd|fhd|hd|sd|4k|hevc|h265)\b/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

export interface NowNext {
  current?: Programme;
  next?: Programme;
}

/** Forme compacte pour le cache : [chaîne, début, fin, titre, description?]. */
type CompactProgramme = [string, number, number, string, string?];

export interface SerializedGuide {
  names: [string, string][];
  programmes: CompactProgramme[];
}

export class Guide {
  private readonly byChannel = new Map<string, Programme[]>();

  /** `nameIndex` : clé de nom de chaîne → identifiant XMLTV. */
  constructor(programmes: Iterable<Programme>, private readonly nameIndex: Map<string, string>) {
    for (const programme of programmes) {
      let list = this.byChannel.get(programme.channel);
      if (!list) this.byChannel.set(programme.channel, (list = []));
      list.push(programme);
    }
    for (const list of this.byChannel.values()) list.sort((a, b) => a.start - b.start);
  }

  get channelCount(): number {
    return this.byChannel.size;
  }

  get programmeCount(): number {
    let count = 0;
    for (const list of this.byChannel.values()) count += list.length;
    return count;
  }

  /** Programmes d'une chaîne : par tvg-id, sinon par nom. */
  programmesFor(channel: Channel): Programme[] | undefined {
    if (channel.tvgId && this.byChannel.has(channel.tvgId)) return this.byChannel.get(channel.tvgId);
    const id = this.nameIndex.get(channelNameKey(channel.name));
    return id ? this.byChannel.get(id) : undefined;
  }

  nowNext(channel: Channel, now = Date.now()): NowNext {
    const list = this.programmesFor(channel);
    if (!list) return {};
    // Recherche dichotomique du dernier programme commencé.
    let low = 0;
    let high = list.length - 1;
    let last = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (list[mid].start <= now) {
        last = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const candidate = last >= 0 ? list[last] : undefined;
    const current = candidate && candidate.stop > now ? candidate : undefined;
    return { current, next: list[last + 1] };
  }

  serialize(): SerializedGuide {
    const programmes: CompactProgramme[] = [];
    for (const list of this.byChannel.values()) {
      for (const p of list) programmes.push(p.desc ? [p.channel, p.start, p.stop, p.title, p.desc] : [p.channel, p.start, p.stop, p.title]);
    }
    return { names: [...this.nameIndex], programmes };
  }

  static deserialize(data: SerializedGuide): Guide {
    const programmes = data.programmes.map(([channel, start, stop, title, desc]) => ({
      channel, start, stop, title, ...(desc ? { desc } : {}),
    }));
    return new Guide(programmes, new Map(data.names));
  }
}

/**
 * Prépare le tri des données XMLTV pour une playlist : ne garde que les chaînes de la playlist
 * (par tvg-id ou par nom) et les programmes de la fenêtre [from, to].
 */
export class GuideBuilder {
  private readonly wanted = new Set<string>();
  private readonly playlistNames = new Set<string>();
  private readonly nameIndex = new Map<string, string>();
  private readonly programmes: Programme[] = [];

  constructor(channels: Channel[], private readonly from: number, private readonly to: number) {
    for (const channel of channels) {
      if (channel.tvgId) this.wanted.add(channel.tvgId);
      this.playlistNames.add(channelNameKey(channel.name));
    }
  }

  addChannel(channel: XmltvChannel): void {
    for (const name of channel.names) {
      const key = channelNameKey(name);
      if (key && this.playlistNames.has(key) && !this.nameIndex.has(key)) {
        this.nameIndex.set(key, channel.id);
        this.wanted.add(channel.id);
      }
    }
  }

  addProgramme(programme: Programme): void {
    if (!this.wanted.has(programme.channel)) return;
    if (programme.stop < this.from || programme.start > this.to) return;
    this.programmes.push(programme);
  }

  build(): Guide {
    return new Guide(this.programmes, this.nameIndex);
  }
}
