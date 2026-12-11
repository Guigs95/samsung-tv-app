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

interface SamsungWebApis {
  productinfo?: { getFirmware?(): string; getModel?(): string };
}

declare global {
  interface Window {
    tizen?: Tizen;
    webapis?: SamsungWebApis;
  }
}

export {};
