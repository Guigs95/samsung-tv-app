import type { Key } from '../platform/keys';
import { FocusManager, type Direction } from './focus';

/** Un écran de l'app : son élément racine et sa zone de focus. */
export interface Screen {
  readonly el: HTMLElement;
  readonly focus: FocusManager;
  /** Gestion spécifique d'une touche ; renvoie true si elle est traitée. */
  onKey?(key: Key): boolean;
  /** Appelé chaque fois que l'écran redevient visible (empilé, ou dévoilé par un retour). */
  onShow?(): void;
  /** Appelé quand l'écran est retiré de la pile. */
  dispose?(): void;
}

const DIRECTIONS: readonly Key[] = ['Up', 'Down', 'Left', 'Right'];

/** Traitement commun des touches dans une zone de focus : flèches et OK. */
export function handleFocusKey(focus: FocusManager, key: Key): boolean {
  if (DIRECTIONS.includes(key)) {
    focus.move(key as Direction);
    return true; // même sans voisin, la flèche est consommée
  }
  if (key === 'Enter') return focus.activate();
  return false;
}

/**
 * Pile d'écrans : seul l'écran du dessus est visible et reçoit les touches.
 * Retour dépile ; sur le dernier écran, `onExitRequest` est appelé.
 */
export class ScreenStack {
  private readonly stack: Screen[] = [];

  constructor(
    private readonly container: HTMLElement,
    private readonly onExitRequest: () => void,
  ) {}

  get top(): Screen | undefined {
    return this.stack[this.stack.length - 1];
  }

  get size(): number {
    return this.stack.length;
  }

  push(screen: Screen): void {
    if (this.top) this.top.el.hidden = true;
    this.stack.push(screen);
    this.container.append(screen.el);
    screen.el.hidden = false;
    screen.onShow?.();
    screen.focus.restore();
  }

  pop(): void {
    const screen = this.stack.pop();
    if (!screen) return;
    screen.dispose?.();
    screen.el.remove();
    if (this.top) {
      this.top.el.hidden = false;
      this.top.onShow?.();
      this.top.focus.restore();
    }
  }

  handleKey(key: Key): void {
    const screen = this.top;
    if (!screen) return;
    if (screen.onKey?.(key)) return;
    if (handleFocusKey(screen.focus, key)) return;
    if (key === 'Back') {
      if (this.stack.length > 1) this.pop();
      else this.onExitRequest();
    }
  }
}
