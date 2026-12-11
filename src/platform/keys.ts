// Touches de la télécommande, et leurs équivalents clavier pour développer dans le navigateur.

export type Key =
  | 'Left' | 'Right' | 'Up' | 'Down' | 'Enter' | 'Back'
  | 'ChannelUp' | 'ChannelDown'
  | 'PlayPause' | 'Play' | 'Pause' | 'Stop'
  | 'Red' | 'Green' | 'Yellow' | 'Blue'
  | `Digit${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;

/** Codes envoyés par la télécommande Samsung (Tizen). */
const TV_KEY_CODES: Record<number, Key> = {
  37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down', 13: 'Enter',
  10009: 'Back',
  427: 'ChannelUp', 428: 'ChannelDown',
  10252: 'PlayPause', 415: 'Play', 19: 'Pause', 413: 'Stop',
  403: 'Red', 404: 'Green', 405: 'Yellow', 406: 'Blue',
  // Clavier virtuel (IME) de la TV : « Terminé » et « Annuler ».
  65376: 'Enter', 65385: 'Back',
  48: 'Digit0', 49: 'Digit1', 50: 'Digit2', 51: 'Digit3', 52: 'Digit4',
  53: 'Digit5', 54: 'Digit6', 55: 'Digit7', 56: 'Digit8', 57: 'Digit9',
};

/** Raccourcis clavier qui simulent la télécommande dans le navigateur. */
const KEYBOARD_KEYS: Record<string, Key> = {
  Backspace: 'Back', Escape: 'Back',
  PageUp: 'ChannelUp', PageDown: 'ChannelDown',
  ' ': 'PlayPause', s: 'Stop',
  r: 'Red', g: 'Green', y: 'Yellow', b: 'Blue',
};

/** Touches à déclarer sur la TV : sans cela, Tizen ne les transmet pas à l'app. */
const KEYS_TO_REGISTER = [
  'ChannelUp', 'ChannelDown',
  'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
  'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
];

export function toKey(event: Pick<KeyboardEvent, 'keyCode' | 'key'>): Key | undefined {
  return TV_KEY_CODES[event.keyCode] ?? KEYBOARD_KEYS[event.key];
}

export function registerTvKeys(): void {
  const input = window.tizen?.tvinputdevice;
  if (!input) return;
  if (input.registerKeyBatch) {
    input.registerKeyBatch(KEYS_TO_REGISTER);
  } else {
    for (const name of KEYS_TO_REGISTER) input.registerKey(name);
  }
}

/** Touches que l'app traite même pendant la saisie dans un champ texte. */
const EDITING_KEYS: ReadonlySet<Key> = new Set(['Enter', 'Back', 'Up', 'Down']);

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/**
 * Pendant la saisie, les lettres, chiffres, espace, flèches gauche/droite et Retour arrière
 * doivent aller au champ : seules Entrée, Échap/Retour et haut/bas restent à l'app.
 */
export function shouldHandleWhileEditing(key: Key, event: Pick<KeyboardEvent, 'key'>): boolean {
  return EDITING_KEYS.has(key) && event.key !== 'Backspace';
}

export function onKey(handler: (key: Key, event: KeyboardEvent) => void): () => void {
  const listener = (event: KeyboardEvent) => {
    const key = toKey(event);
    if (!key) return;
    if (isTextField(event.target) && !shouldHandleWhileEditing(key, event)) return;
    event.preventDefault();
    handler(key, event);
  };
  window.addEventListener('keydown', listener);
  return () => window.removeEventListener('keydown', listener);
}

/** Quitte l'app sur la TV ; sans effet dans le navigateur. */
export function exitApp(): void {
  window.tizen?.application.getCurrentApplication().exit();
}
