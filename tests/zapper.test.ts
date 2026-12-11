import { describe, expect, it } from 'vitest';
import { Zapper } from '../src/player/zapper';

/** Numéros 1..n, comme une playlist complète. */
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('Zapper', () => {
  it('passe à la chaîne suivante et précédente en bouclant', () => {
    const zapper = new Zapper(range(3), 2);
    expect(zapper.next()).toBe(0);
    expect(zapper.previous()).toBe(2);
    expect(zapper.previous()).toBe(1);
  });

  it('borne la chaîne de départ', () => {
    expect(new Zapper(range(3), 10).index).toBe(2);
    expect(new Zapper(range(3), -1).index).toBe(0);
  });

  it('va à la chaîne dont on a tapé le numéro', () => {
    const zapper = new Zapper(range(120), 0);
    zapper.typeDigit(1);
    zapper.typeDigit(2);
    expect(zapper.pendingNumber).toBe('12');
    expect(zapper.commitNumber()).toBe(11);
    expect(zapper.pendingNumber).toBe('');
  });

  it('ignore un numéro inexistant', () => {
    const zapper = new Zapper(range(10), 4);
    zapper.typeDigit(4);
    zapper.typeDigit(2);
    expect(zapper.commitNumber()).toBeUndefined();
    expect(zapper.index).toBe(4);
    zapper.typeDigit(0);
    expect(zapper.commitNumber()).toBeUndefined();
  });

  it('ignore les zéros en tête', () => {
    const zapper = new Zapper(range(10), 0);
    zapper.typeDigit(0);
    zapper.typeDigit(7);
    expect(zapper.pendingNumber).toBe('7');
  });

  it('refuse une liste vide', () => {
    expect(() => new Zapper([], 0)).toThrow();
  });

  it('cherche le numéro de chaîne dans une liste partielle (groupe, favoris)', () => {
    const zapper = new Zapper([5, 12, 40], 0);
    zapper.typeDigit(4);
    zapper.typeDigit(0);
    expect(zapper.commitNumber()).toBe(2);
    zapper.typeDigit(7);
    expect(zapper.commitNumber()).toBeUndefined();
    expect(zapper.index).toBe(2);
  });
});
