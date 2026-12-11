// Navigation spatiale : depuis l'élément courant, trouver le voisin le plus proche
// dans la direction demandée, d'après la position des éléments à l'écran.

export type Direction = 'Up' | 'Down' | 'Left' | 'Right';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Écart entre deux intervalles [a1, a2] et [b1, b2] ; 0 s'ils se chevauchent. */
function gap(a1: number, a2: number, b1: number, b2: number): number {
  return Math.max(0, b1 - a2, a1 - b2);
}

/**
 * Index du meilleur candidat dans la direction `dir`, ou -1 s'il n'y en a pas.
 * Score = distance dans l'axe de déplacement + pénalité forte pour le décalage
 * sur l'axe perpendiculaire : on préfère rester sur la même ligne ou colonne.
 * Gauche/droite exigent un chevauchement vertical ; haut/bas peuvent changer de zone.
 */
export function findNext(from: Rect, candidates: readonly Rect[], dir: Direction): number {
  const fromCx = (from.left + from.right) / 2;
  const fromCy = (from.top + from.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;

  candidates.forEach((c, i) => {
    const cx = (c.left + c.right) / 2;
    const cy = (c.top + c.bottom) / 2;
    let primary: number;
    let secondary: number;
    let centerOffset: number;

    switch (dir) {
      case 'Right':
        if (cx <= fromCx || c.left < from.right - 1) return;
        primary = c.left - from.right;
        secondary = gap(from.top, from.bottom, c.top, c.bottom);
        centerOffset = Math.abs(cy - fromCy);
        break;
      case 'Left':
        if (cx >= fromCx || c.right > from.left + 1) return;
        primary = from.left - c.right;
        secondary = gap(from.top, from.bottom, c.top, c.bottom);
        centerOffset = Math.abs(cy - fromCy);
        break;
      case 'Down':
        if (cy <= fromCy || c.top < from.bottom - 1) return;
        primary = c.top - from.bottom;
        secondary = gap(from.left, from.right, c.left, c.right);
        centerOffset = Math.abs(cx - fromCx);
        break;
      case 'Up':
        if (cy >= fromCy || c.bottom > from.top + 1) return;
        primary = from.top - c.bottom;
        secondary = gap(from.left, from.right, c.left, c.right);
        centerOffset = Math.abs(cx - fromCx);
        break;
    }

    // Gauche/droite restent sur la même rangée : pas de saut en diagonale vers une autre zone.
    if ((dir === 'Left' || dir === 'Right') && secondary > 0) return;

    const score = Math.max(0, primary) + secondary * 8 + centerOffset * 0.1;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });

  return best;
}

export const FOCUSABLE = '[data-focusable]';
const FOCUSED_CLASS = 'is-focused';

/**
 * Gère le focus dans une zone (un écran, une boîte de dialogue).
 * Les éléments navigables portent l'attribut `data-focusable`.
 */
export class FocusManager {
  private current: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement) {}

  get focused(): HTMLElement | null {
    return this.current && this.root.contains(this.current) ? this.current : null;
  }

  items(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => !el.hasAttribute('disabled') && !el.closest('[hidden]'),
    );
  }

  focus(el: HTMLElement): void {
    if (this.current === el) return;
    this.current?.classList.remove(FOCUSED_CLASS);
    this.current = el;
    el.classList.add(FOCUSED_CLASS);
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** Remet le focus sur l'élément courant s'il existe encore, sinon sur le premier. */
  restore(): void {
    const el = this.focused ?? this.items()[0];
    if (el) {
      this.current = null;
      this.focus(el);
    }
  }

  move(dir: Direction): boolean {
    const from = this.focused;
    if (!from) {
      this.restore();
      return this.focused !== null;
    }
    const others = this.items().filter((el) => el !== from);
    const index = findNext(from.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), dir);
    if (index < 0) return false;
    this.focus(others[index]);
    return true;
  }

  activate(): boolean {
    const el = this.focused;
    if (!el) return false;
    el.click();
    return true;
  }
}
