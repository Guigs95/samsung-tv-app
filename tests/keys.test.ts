import { describe, expect, it } from 'vitest';
import { shouldHandleWhileEditing, toKey } from '../src/platform/keys';

describe('toKey', () => {
  it('traduit les codes de la télécommande Samsung', () => {
    expect(toKey({ keyCode: 10009, key: '' })).toBe('Back');
    expect(toKey({ keyCode: 427, key: '' })).toBe('ChannelUp');
    expect(toKey({ keyCode: 10252, key: '' })).toBe('PlayPause');
    expect(toKey({ keyCode: 403, key: '' })).toBe('Red');
    expect(toKey({ keyCode: 53, key: '5' })).toBe('Digit5');
  });

  it('traduit les flèches et Entrée', () => {
    expect(toKey({ keyCode: 37, key: 'ArrowLeft' })).toBe('Left');
    expect(toKey({ keyCode: 13, key: 'Enter' })).toBe('Enter');
  });

  it('simule la télécommande au clavier', () => {
    expect(toKey({ keyCode: 27, key: 'Escape' })).toBe('Back');
    expect(toKey({ keyCode: 33, key: 'PageUp' })).toBe('ChannelUp');
    expect(toKey({ keyCode: 32, key: ' ' })).toBe('PlayPause');
  });

  it('ignore les touches inconnues', () => {
    expect(toKey({ keyCode: 999, key: 'F13' })).toBeUndefined();
  });
});

describe('clavier virtuel et saisie', () => {
  it('traduit les touches Terminé et Annuler du clavier de la TV', () => {
    expect(toKey({ keyCode: 65376, key: '' })).toBe('Enter');
    expect(toKey({ keyCode: 65385, key: '' })).toBe('Back');
  });

  it('laisse au champ texte les touches de saisie', () => {
    expect(shouldHandleWhileEditing('Back', { key: 'Backspace' })).toBe(false);
    expect(shouldHandleWhileEditing('PlayPause', { key: ' ' })).toBe(false);
    expect(shouldHandleWhileEditing('Left', { key: 'ArrowLeft' })).toBe(false);
    expect(shouldHandleWhileEditing('Digit5', { key: '5' })).toBe(false);
  });

  it("garde pour l'app Entrée, Échap et haut/bas", () => {
    expect(shouldHandleWhileEditing('Enter', { key: 'Enter' })).toBe(true);
    expect(shouldHandleWhileEditing('Back', { key: 'Escape' })).toBe(true);
    expect(shouldHandleWhileEditing('Down', { key: 'ArrowDown' })).toBe(true);
  });
});
