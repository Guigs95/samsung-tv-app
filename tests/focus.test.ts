import { describe, expect, it } from 'vitest';
import { findNext, type Rect } from '../src/ui/focus';

/** Grille 3 × 3 de cases 100×100 espacées de 20 px ; index = ligne * 3 + colonne. */
const cell = (row: number, col: number): Rect => ({
  left: col * 120,
  top: row * 120,
  right: col * 120 + 100,
  bottom: row * 120 + 100,
});
const grid = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => cell(row, col)));
const indexOf = (rect: Rect) => grid.indexOf(rect);

describe('findNext', () => {
  const center = cell(1, 1);
  const others = grid.filter((r) => r.left !== center.left || r.top !== center.top);
  const next = (dir: Parameters<typeof findNext>[2]) => {
    const i = findNext(center, others, dir);
    return i < 0 ? -1 : indexOf(others[i]);
  };

  it('va au voisin direct dans chaque direction', () => {
    expect(next('Right')).toBe(5);
    expect(next('Left')).toBe(3);
    expect(next('Down')).toBe(7);
    expect(next('Up')).toBe(1);
  });

  it("renvoie -1 au bord de l'écran", () => {
    const corner = grid[0];
    const rest = grid.slice(1);
    expect(findNext(corner, rest, 'Left')).toBe(-1);
    expect(findNext(corner, rest, 'Up')).toBe(-1);
  });

  it('préfère rester sur la même ligne plutôt que la case la plus proche en diagonale', () => {
    const from: Rect = { left: 0, top: 0, right: 100, bottom: 100 };
    const sameRowFar: Rect = { left: 400, top: 0, right: 500, bottom: 100 };
    const diagonalNear: Rect = { left: 150, top: 150, right: 250, bottom: 250 };
    expect(findNext(from, [diagonalNear, sameRowFar], 'Right')).toBe(1);
  });

  it('ne sort pas de la rangée avec gauche/droite', () => {
    const menuButton: Rect = { left: 1400, top: 0, right: 1600, bottom: 80 };
    const tileBelowLeft: Rect = { left: 800, top: 200, right: 1160, bottom: 380 };
    expect(findNext(menuButton, [tileBelowLeft], 'Left')).toBe(-1);
    expect(findNext(menuButton, [tileBelowLeft], 'Down')).toBe(0);
  });

  it('passe en diagonale avec haut/bas quand rien n\'est aligné', () => {
    const tile: Rect = { left: 0, top: 200, right: 360, bottom: 380 };
    const menuRight: Rect = { left: 1400, top: 0, right: 1600, bottom: 80 };
    expect(findNext(tile, [menuRight], 'Up')).toBe(0);
  });

  it('passe d\'un menu large à la grille dessous en choisissant la case alignée', () => {
    const menuButton: Rect = { left: 900, top: 0, right: 1100, bottom: 80 };
    const tiles: Rect[] = [0, 1, 2, 3].map((col) => ({
      left: col * 400,
      top: 200,
      right: col * 400 + 360,
      bottom: 380,
    }));
    expect(findNext(menuButton, tiles, 'Down')).toBe(2);
  });
});
