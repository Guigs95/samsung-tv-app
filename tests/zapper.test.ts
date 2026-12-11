import { describe, expect, it } from 'vitest';
import { Zapper } from '../src/player/zapper';

describe('Zapper', () => {
  it('passe à la chaîne suivante et précédente en bouclant', () => {
    const zapper = new Zapper(3, 2);
    expect(zapper.next()).toBe(0);
    expect(zapper.previous()).toBe(2);
    expect(zapper.previous()).toBe(1);
  });

  it('borne la chaîne de départ', () => {
    expect(new Zapper(3, 10).index).toBe(2);
    expect(new Zapper(3, -1).index).toBe(0);
  });

  it('va à la chaîne dont on a tapé le numéro', () => {
    const zapper = new Zapper(120, 0);
    zapper.typeDigit(1);
    zapper.typeDigit(2);
    expect(zapper.pendingNumber).toBe('12');
    expect(zapper.commitNumber()).toBe(11);
    expect(zapper.pendingNumber).toBe('');
  });

  it('ignore un numéro inexistant', () => {
    const zapper = new Zapper(10, 4);
    zapper.typeDigit(4);
    zapper.typeDigit(2);
    expect(zapper.commitNumber()).toBeUndefined();
    expect(zapper.index).toBe(4);
    zapper.typeDigit(0);
    expect(zapper.commitNumber()).toBeUndefined();
  });

  it('ignore les zéros en tête', () => {
    const zapper = new Zapper(10, 0);
    zapper.typeDigit(0);
    zapper.typeDigit(7);
    expect(zapper.pendingNumber).toBe('7');
  });

  it('refuse une playlist vide', () => {
    expect(() => new Zapper(0, 0)).toThrow();
  });
});
