// Déclarations minimales des API Tizen / Samsung utilisées par l'app.
// Elles n'existent que sur la TV : toujours tester leur présence.

interface TizenTvInputDevice {
  registerKey(keyName: string): void;
  registerKeyBatch?(keyNames: string[], onSuccess?: () => void, onError?: (e: unknown) => void): void;
}

interface TizenApplication {
  exit(): void;
}

interface Tizen {
  tvinputdevice: TizenTvInputDevice;
  application: { getCurrentApplication(): TizenApplication };
}

/** Sous-ensemble de webapis.avplay (lecteur natif Samsung). Toutes les méthodes peuvent lever une exception. */
export interface AVPlayListener {
  onbufferingstart?(): void;
  onbufferingprogress?(percent: number): void;
  onbufferingcomplete?(): void;
  onstreamcompleted?(): void;
  oncurrentplaytime?(ms: number): void;
  onerror?(eventType: string): void;
  onevent?(eventType: string, eventData: string): void;
}

type AVPlayState = 'NONE' | 'IDLE' | 'READY' | 'PLAYING' | 'PAUSED';

export interface AVPlay {
  open(url: string): void;
  close(): void;
  prepareAsync(onSuccess: () => void, onError: (error: unknown) => void): void;
  play(): void;
  pause(): void;
  stop(): void;
  suspend(): void;
  restore(): void;
  getState(): AVPlayState;
  setListener(listener: AVPlayListener): void;
  setDisplayRect(x: number, y: number, width: number, height: number): void;
  setDisplayMethod(method: string): void;
}

interface SamsungWebApis {
  avplay?: AVPlay;
  productinfo?: { getFirmware?(): string; getModel?(): string };
}

declare global {
  interface Window {
    tizen?: Tizen;
    webapis?: SamsungWebApis;
  }
}

export {};
