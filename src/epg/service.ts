// Cycle de vie du guide : restauration depuis le cache, rechargement, mise en cache.
import type { Channel } from '../iptv/m3u';
import { cacheGuide, getCachedGuide } from '../iptv/store';
import { Guide } from './guide';
import { loadGuide } from './loader';
import { setGuide } from './state';

/** Au-delà, le guide en cache est rechargé en arrière-plan. */
const MAX_AGE_MS = 6 * 3_600_000;

/** Restaure le guide en cache s'il correspond à `url` ; renvoie true s'il est encore frais. */
export function restoreGuide(url: string | undefined, now = Date.now()): boolean {
  const cached = getCachedGuide();
  if (!url || !cached || cached.url !== url) {
    setGuide(undefined);
    return false;
  }
  try {
    setGuide(Guide.deserialize(cached.guide));
  } catch {
    setGuide(undefined);
    return false;
  }
  return now - cached.loadedAt < MAX_AGE_MS;
}

export interface GuideRefresh {
  guide: Guide;
  /** false si le guide est trop gros pour le cache : il sera retéléchargé au prochain lancement. */
  cached: boolean;
}

export async function refreshGuide(url: string, channels: Channel[]): Promise<GuideRefresh> {
  const guide = await loadGuide(url, channels);
  setGuide(guide);
  const cached = cacheGuide({ url, loadedAt: Date.now(), guide: guide.serialize() });
  return { guide, cached };
}
