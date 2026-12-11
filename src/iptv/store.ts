// Persistance locale (localStorage) : URL de playlist, playlist en cache, favoris, dernière chaîne.
import type { Playlist } from './m3u';

const KEYS = {
  playlistUrl: 'iptv.playlistUrl',
  playlist: 'iptv.playlist',
  favorites: 'iptv.favorites',
  lastChannel: 'iptv.lastChannel',
  resumeOnStart: 'iptv.resumeOnStart',
} as const;

export interface CachedPlaylist {
  url: string;
  loadedAt: number;
  playlist: Playlist;
}

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined; // valeur corrompue : on l'ignore
  }
}

/** Renvoie false si le stockage est plein (playlist très volumineuse). */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    localStorage.removeItem(key);
    return false;
  }
}

export function getPlaylistUrl(): string | undefined {
  return read<string>(KEYS.playlistUrl);
}

export function setPlaylistUrl(url: string): void {
  write(KEYS.playlistUrl, url);
}

export function getCachedPlaylist(): CachedPlaylist | undefined {
  const cached = read<CachedPlaylist>(KEYS.playlist);
  return cached?.playlist?.channels?.length ? cached : undefined;
}

export function cachePlaylist(cached: CachedPlaylist): boolean {
  return write(KEYS.playlist, cached);
}

/** Les favoris sont repérés par l'URL du flux, stable d'un chargement à l'autre. */
export function getFavorites(): Set<string> {
  return new Set(read<string[]>(KEYS.favorites) ?? []);
}

/** Ajoute ou retire un favori ; renvoie le nouvel état. */
export function toggleFavorite(streamUrl: string): boolean {
  const favorites = getFavorites();
  const added = !favorites.delete(streamUrl);
  if (added) favorites.add(streamUrl);
  write(KEYS.favorites, [...favorites]);
  return added;
}

export function getLastChannel(): string | undefined {
  return read<string>(KEYS.lastChannel);
}

export function setLastChannel(streamUrl: string): void {
  write(KEYS.lastChannel, streamUrl);
}

/** Relancer la dernière chaîne regardée au démarrage de l'app. */
export function getResumeOnStart(): boolean {
  return read<boolean>(KEYS.resumeOnStart) ?? false;
}

export function setResumeOnStart(enabled: boolean): void {
  write(KEYS.resumeOnStart, enabled);
}
