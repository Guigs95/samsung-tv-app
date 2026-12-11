// Liste verticale virtualisée pilotée par index : seules les lignes visibles existent dans le DOM.
// Indispensable pour des playlists de plusieurs milliers de chaînes sur une TV peu puissante.

/** Lignes [start, end) à afficher, marge comprise. */
export function visibleRange(
  scrollTop: number,
  viewportHeight: number,
  itemHeight: number,
  count: number,
  overscan: number,
): [number, number] {
  const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const end = Math.min(count, Math.ceil((scrollTop + viewportHeight) / itemHeight) + overscan);
  return [start, Math.max(start, end)];
}

/** Défilement minimal pour que la ligne `index` soit visible, avec `margin` lignes de contexte. */
export function scrollToShow(
  index: number,
  scrollTop: number,
  viewportHeight: number,
  itemHeight: number,
  count: number,
  margin = 1,
): number {
  const maxScroll = Math.max(0, count * itemHeight - viewportHeight);
  const top = (index - margin) * itemHeight;
  const bottom = (index + 1 + margin) * itemHeight;
  let next = scrollTop;
  if (top < next) next = top;
  else if (bottom > next + viewportHeight) next = bottom - viewportHeight;
  return Math.min(Math.max(0, next), maxScroll);
}

export interface VirtualListOptions {
  /** Hauteur d'une ligne, marge comprise (px). */
  itemHeight: number;
  /** Hauteur de la zone visible (px), fixée par le CSS. */
  viewportHeight: number;
  renderItem(index: number): HTMLElement;
  /** Message affiché quand la liste est vide. */
  emptyText?: string;
  overscan?: number;
}

export class VirtualList {
  readonly el: HTMLElement;
  private readonly content: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly rows = new Map<number, HTMLElement>();
  private count = 0;
  private current = 0;
  private scrollTop = 0;
  private active = false;

  constructor(private readonly options: VirtualListOptions) {
    this.el = document.createElement('div');
    this.el.className = 'vlist';
    this.el.style.height = `${options.viewportHeight}px`;
    this.content = document.createElement('div');
    this.content.className = 'vlist-content';
    this.empty = document.createElement('p');
    this.empty.className = 'vlist-empty';
    this.el.append(this.content, this.empty);
  }

  get selected(): number {
    return this.current;
  }

  get size(): number {
    return this.count;
  }

  get pageSize(): number {
    return Math.max(1, Math.floor(this.options.viewportHeight / this.options.itemHeight) - 1);
  }

  /** Remplace le contenu : `count` lignes, sélection sur `selected`. */
  reset(count: number, selected = 0, emptyText = this.options.emptyText ?? ''): void {
    this.clearRows();
    this.count = count;
    this.current = clamp(selected, count);
    this.scrollTop = 0;
    this.empty.textContent = emptyText;
    this.empty.hidden = count > 0;
    this.content.style.height = `${count * this.options.itemHeight}px`;
    this.scrollTop = scrollToShow(this.current, 0, this.options.viewportHeight, this.options.itemHeight, count);
    this.render();
  }

  /** Redessine les lignes visibles (données modifiées, même nombre de lignes). */
  refresh(): void {
    this.clearRows();
    this.render();
  }

  select(index: number): boolean {
    const next = clamp(index, this.count);
    if (next === this.current || this.count === 0) return false;
    this.current = next;
    this.scrollTop = scrollToShow(next, this.scrollTop, this.options.viewportHeight, this.options.itemHeight, this.count);
    this.render();
    return true;
  }

  move(delta: number): boolean {
    return this.select(this.current + delta);
  }

  setActive(active: boolean): void {
    this.active = active;
    this.el.classList.toggle('is-active', active);
    this.render();
  }

  private clearRows(): void {
    for (const row of this.rows.values()) row.remove();
    this.rows.clear();
  }

  private render(): void {
    const { itemHeight, viewportHeight, overscan = 4 } = this.options;
    this.content.style.transform = `translateY(${-this.scrollTop}px)`;
    const [start, end] = visibleRange(this.scrollTop, viewportHeight, itemHeight, this.count, overscan);

    for (const [index, row] of this.rows) {
      if (index < start || index >= end) {
        row.remove();
        this.rows.delete(index);
      }
    }
    for (let index = start; index < end; index++) {
      let row = this.rows.get(index);
      if (!row) {
        row = this.options.renderItem(index);
        row.style.top = `${index * itemHeight}px`;
        this.rows.set(index, row);
        this.content.append(row);
      }
      const isCurrent = index === this.current;
      row.classList.toggle('is-focused', isCurrent && this.active);
      row.classList.toggle('is-selected', isCurrent && !this.active);
    }
  }
}

function clamp(index: number, count: number): number {
  return count === 0 ? 0 : Math.min(Math.max(0, index), count - 1);
}
