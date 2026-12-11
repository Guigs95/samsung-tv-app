import type { AVPlay } from '../platform/tizen';
import type { Player, PlayerEvents } from './player';

// Lecteur natif Samsung (webapis.avplay).
// La vidéo est dessinée sur un plan matériel situé DERRIÈRE la page web : l'élément
// <object type="application/avplayer"> réserve la zone, et la page doit être transparente.

const SCREEN = { width: 1920, height: 1080 };

const ERRORS: Record<string, string> = {
  PLAYER_ERROR_CONNECTION_FAILED: 'Connexion au flux impossible.',
  PLAYER_ERROR_INVALID_URI: 'Adresse du flux invalide.',
  PLAYER_ERROR_NOT_SUPPORTED_FILE: 'Format de flux non pris en charge.',
  PLAYER_ERROR_NOT_SUPPORTED_FORMAT: 'Format de flux non pris en charge.',
  PLAYER_ERROR_STREAMING_PLAYER: 'Le flux a été interrompu.',
};

function describe(error: unknown): string {
  const name = typeof error === 'string' ? error : (error as { name?: string })?.name ?? '';
  return ERRORS[name] ?? 'Lecture impossible sur ce flux.';
}

export class AvPlayPlayer implements Player {
  private readonly surface: HTMLObjectElement;
  /** Incrémenté à chaque ouverture : un prepareAsync en retard est ignoré. */
  private token = 0;

  constructor(
    private readonly av: AVPlay,
    container: HTMLElement,
    private readonly events: PlayerEvents,
  ) {
    this.surface = document.createElement('object');
    this.surface.type = 'application/avplayer';
    this.surface.className = 'video-layer';
    container.prepend(this.surface);
  }

  async open(url: string): Promise<void> {
    const token = ++this.token;
    this.close();
    this.events.onState('loading');
    try {
      this.av.open(url);
      this.av.setListener({
        onbufferingstart: () => token === this.token && this.events.onState('loading'),
        onbufferingcomplete: () => token === this.token && this.events.onState('playing'),
        onstreamcompleted: () => token === this.token && this.events.onState('ended'),
        onerror: (type) => token === this.token && this.fail(type),
      });
      this.av.setDisplayRect(0, 0, SCREEN.width, SCREEN.height);
      this.av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
      await new Promise<void>((resolve, reject) => this.av.prepareAsync(resolve, reject));
      if (token !== this.token) return; // une autre chaîne a été demandée entre-temps
      this.av.play();
      this.events.onState('playing');
    } catch (error) {
      if (token === this.token) this.fail(error);
    }
  }

  togglePause(): void {
    try {
      const state = this.av.getState();
      if (state === 'PLAYING') {
        this.av.pause();
        this.events.onState('paused');
      } else if (state === 'PAUSED') {
        this.av.play();
        this.events.onState('playing');
      }
    } catch (error) {
      this.fail(error);
    }
  }

  stop(): void {
    this.token++;
    this.close();
    this.events.onState('idle');
  }

  suspend(): void {
    try {
      this.av.suspend();
    } catch {
      /* rien à suspendre */
    }
  }

  resume(): void {
    try {
      this.av.restore();
    } catch {
      /* rien à restaurer */
    }
  }

  destroy(): void {
    this.stop();
    this.surface.remove();
  }

  private close(): void {
    try {
      const state = this.av.getState();
      if (state !== 'NONE') {
        if (state !== 'IDLE') this.av.stop();
        this.av.close();
      }
    } catch {
      /* déjà fermé */
    }
  }

  private fail(error: unknown): void {
    this.close();
    this.events.onState('error');
    this.events.onError(describe(error));
  }
}
