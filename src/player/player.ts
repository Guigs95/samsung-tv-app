// Interface commune aux deux lecteurs : AVPlay sur la TV, <video> + hls.js dans le navigateur.

export type PlayerState = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';

export interface PlayerEvents {
  onState(state: PlayerState): void;
  onError(message: string): void;
}

export interface Player {
  /** Ouvre et lance un flux. Un nouvel appel annule le chargement précédent. */
  open(url: string): Promise<void>;
  togglePause(): void;
  stop(): void;
  /** L'app passe en arrière-plan / revient au premier plan. */
  suspend(): void;
  resume(): void;
  destroy(): void;
}

/** Choisit le lecteur selon la plateforme et ajoute sa surface vidéo dans `container`. */
export async function createPlayer(container: HTMLElement, events: PlayerEvents): Promise<Player> {
  const avplay = window.webapis?.avplay;
  if (avplay) {
    const { AvPlayPlayer } = await import('./avplay');
    return new AvPlayPlayer(avplay, container, events);
  }
  const { Html5Player } = await import('./html5');
  return new Html5Player(container, events);
}
