// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { scrollToShow, VirtualList, visibleRange } from '../src/ui/virtual-list';

describe('visibleRange', () => {
  it('ne garde que les lignes visibles, marge comprise', () => {
    expect(visibleRange(0, 500, 100, 1000, 2)).toEqual([0, 7]);
    expect(visibleRange(1000, 500, 100, 1000, 2)).toEqual([8, 17]);
  });

  it('reste dans les bornes de la liste', () => {
    expect(visibleRange(0, 500, 100, 3, 2)).toEqual([0, 3]);
    expect(visibleRange(0, 500, 100, 0, 2)).toEqual([0, 0]);
  });
});

describe('scrollToShow', () => {
  it('ne défile pas si la ligne est déjà visible', () => {
    expect(scrollToShow(2, 0, 500, 100, 100)).toBe(0);
  });

  it('défile juste assez vers le bas, avec une ligne de contexte', () => {
    expect(scrollToShow(5, 0, 500, 100, 100)).toBe(200);
  });

  it('défile vers le haut et reste dans les bornes', () => {
    expect(scrollToShow(0, 300, 500, 100, 100)).toBe(0);
    expect(scrollToShow(99, 0, 500, 100, 100)).toBe(9500);
  });
});

describe('VirtualList', () => {
  const make = () =>
    new VirtualList({
      itemHeight: 100,
      viewportHeight: 500,
      renderItem: (i) => Object.assign(document.createElement('div'), { textContent: `row ${i}` }),
    });

  it('ne crée dans le DOM que les lignes visibles', () => {
    const list = make();
    list.reset(10000);
    expect(list.el.querySelectorAll('.vlist-content > div').length).toBeLessThan(15);
  });

  it('marque la ligne sélectionnée selon que la liste est active ou non', () => {
    const list = make();
    list.reset(20, 3);
    list.setActive(true);
    expect(list.el.querySelector('.is-focused')?.textContent).toBe('row 3');
    list.setActive(false);
    expect(list.el.querySelector('.is-selected')?.textContent).toBe('row 3');
    expect(list.el.querySelector('.is-focused')).toBeNull();
  });

  it('borne les déplacements', () => {
    const list = make();
    list.reset(5);
    expect(list.move(-1)).toBe(false);
    list.move(10);
    expect(list.selected).toBe(4);
  });
});
