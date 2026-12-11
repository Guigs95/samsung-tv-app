// Téléchargement et analyse d'une playlist.
import { M3uError, parseM3u, type Playlist } from './m3u';
import { cachePlaylist, setPlaylistUrl } from './store';

const TIMEOUT_MS = 20_000;

export class PlaylistLoadError extends Error {
  override name = 'PlaylistLoadError';
}

/**
 * Dans le navigateur de dev, la plupart des serveurs IPTV refusent les requêtes cross-origin (CORS) :
 * on passe par le proxy du serveur Vite. Sur la TV, `<access origin="*">` suffit.
 */
export function networkUrl(url: string): string {
  if (!import.meta.env.DEV) return url;
  return proxiedUrl(url, window.location.origin);
}

/**
 * Adresse vue à travers le proxy de dev : https://hôte/chemin → /__proxy/https/hôte/chemin.
 * Les adresses du serveur de dev lui-même (déjà proxifiées ou locales) sont laissées telles quelles.
 */
export function proxiedUrl(url: string, devOrigin: string): string {
  if (url.startsWith(devOrigin) || url.startsWith('/')) return url;
  const match = /^(https?):\/\/(.+)$/i.exec(url);
  return match ? `/__proxy/${match[1].toLowerCase()}/${match[2]}` : url;
}

export async function fetchText(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(networkUrl(url), { signal: controller.signal });
    if (!response.ok) throw new PlaylistLoadError(`Le serveur a répondu ${response.status}.`);
    return await response.text();
  } catch (error) {
    if (error instanceof PlaylistLoadError) throw error;
    if (controller.signal.aborted) throw new PlaylistLoadError('Délai dépassé : le serveur ne répond pas.');
    throw new PlaylistLoadError('Impossible de joindre le serveur. Vérifiez l\'adresse et la connexion.');
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeUrl(input: string): string {
  const url = input.trim();
  if (!/^https?:\/\/\S+$/i.test(url)) {
    throw new PlaylistLoadError('Saisissez une adresse commençant par http:// ou https://.');
  }
  return url;
}

export interface LoadResult {
  playlist: Playlist;
  /** false si la playlist est trop grosse pour être gardée en cache. */
  cached: boolean;
}

/** Télécharge, analyse, puis mémorise l'URL et la playlist. Lève PlaylistLoadError ou M3uError. */
export async function loadPlaylist(input: string): Promise<LoadResult> {
  const url = normalizeUrl(input);
  const playlist = parseM3u(await fetchText(url));
  setPlaylistUrl(url);
  const cached = cachePlaylist({ url, loadedAt: Date.now(), playlist });
  return { playlist, cached };
}

export function errorMessage(error: unknown): string {
  if (error instanceof PlaylistLoadError || error instanceof M3uError) return error.message;
  return 'Erreur inattendue lors du chargement de la playlist.';
}
