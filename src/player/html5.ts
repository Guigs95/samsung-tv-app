import type Hls from 'hls.js';
import { networkUrl } from '../iptv/loader';
import type { Player, PlayerEvents } from './player';

// Lecteur du navigateur, pour développer sans TV : <video> natif, hls.js pour le HLS.
// Les flux MPEG-TS bruts (.ts) ne sont lisibles que sur la TV.
// hls.js (~500 kB) n'est chargé qu'en dev : le build de production, destiné à la TV, ne l'embarque pas.

export function isHlsUrl(url: string): boolean {
  return /\.m3u8(\?|#|$)/i.test(url) || /[?&](type|format)=m3u8/i.test(url);
}

export function isRawTsUrl(url: string): boolean {
  return /\.ts(\?|#|$)/i.test(url);
}

export class Html5Player implements Player {
  private readonly video: HTMLVideoElement;
  private hls: Hls | null = null;
  private token = 0;

  constructor(container: HTMLElement, private readonly events: PlayerEvents) {
    this.video = document.createElement('video');
    this.video.className = 'video-layer';
    this.video.playsInline = true;
    container.prepend(this.video);

    this.video.addEventListener('waiting', () => this.events.onState('loading'));
    this.video.addEventListener('playing', () => {
      this.video.style.visibility = 'visible';
      this.events.onState('playing');
    });
    this.video.addEventListener('pause', () => {
      if (this.video.src && !this.video.ended) this.events.onState('paused');
    });
    this.video.addEventListener('ended', () => this.events.onState('ended'));
    this.video.addEventListener('error', () => {
      if (this.video.getAttribute('src')) this.fail('Lecture impossible sur ce flux.');
    });
  }

  async open(url: string): Promise<void> {
    const token = ++this.token;
    this.reset();
    this.events.onState('loading');

    if (isRawTsUrl(url)) {
      this.fail('Flux MPEG-TS : lisible sur la TV uniquement, pas dans le navigateur.');
      return;
    }

    const HlsClass = isHlsUrl(url) ? await loadHls() : undefined;
    if (token !== this.token) return;
    if (isHlsUrl(url) && !HlsClass && !this.video.canPlayType('application/vnd.apple.mpegurl')) {
      this.fail('Flux HLS : lisible sur la TV, ou dans le navigateur avec npm run dev.');
      return;
    }

    if (HlsClass) {
      const hls = new HlsClass({
        // En dev, chaque requête (playlist, segments) passe par le proxy du serveur Vite.
        // Les adresses relatives des sous-playlists se résolvent ensuite d'elles-mêmes sous /__proxy/.
        xhrSetup: (xhr, requestUrl) => {
          const proxied = networkUrl(requestUrl);
          if (proxied !== requestUrl) xhr.open('GET', proxied, true);
        },
      });
      this.hls = hls;
      hls.on(HlsClass.Events.ERROR, (_event, data) => {
        if (data.fatal && token === this.token) this.fail(hlsErrorMessage(data.type));
      });
      hls.loadSource(url);
      hls.attachMedia(this.video);
    } else {
      this.video.src = url;
    }

    try {
      await this.video.play();
    } catch (error) {
      // AbortError : une autre chaîne a été demandée entre-temps.
      if (token === this.token && (error as DOMException)?.name !== 'AbortError') {
        this.fail('Lecture impossible sur ce flux.');
      }
    }
  }

  togglePause(): void {
    if (this.video.paused) void this.video.play();
    else this.video.pause();
  }

  stop(): void {
    this.token++;
    this.reset();
    this.events.onState('idle');
  }

  suspend(): void {
    this.video.pause();
  }

  resume(): void {
    if (this.video.getAttribute('src')) void this.video.play().catch(() => undefined);
  }

  destroy(): void {
    this.stop();
    this.video.remove();
  }

  private reset(): void {
    // Sans cela, la dernière image de la chaîne précédente reste affichée pendant le chargement.
    this.video.style.visibility = 'hidden';
    this.hls?.destroy();
    this.hls = null;
    this.video.removeAttribute('src');
    this.video.load();
  }

  private fail(message: string): void {
    this.reset();
    this.events.onState('error');
    this.events.onError(message);
  }
}

/** hls.js en dev uniquement ; `undefined` en production ou si le navigateur ne gère pas MSE. */
async function loadHls(): Promise<typeof Hls | undefined> {
  if (!import.meta.env.DEV) return undefined;
  const { default: HlsClass } = await import('hls.js');
  return HlsClass.isSupported() ? HlsClass : undefined;
}

function hlsErrorMessage(type: string): string {
  if (type === 'networkError') return 'Connexion au flux impossible.';
  if (type === 'mediaError') return 'Format de flux non pris en charge par le navigateur.';
  return 'Lecture impossible sur ce flux.';
}
