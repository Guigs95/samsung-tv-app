// Logique de zapping, indépendante de l'affichage : chaîne courante, P+/P-, saisie d'un numéro.

export const NUMBER_ENTRY_DELAY_MS = 1500;
const MAX_DIGITS = 5;

export class Zapper {
  private digits = '';

  private readonly count: number;

  /** `numbers` : numéro de chaîne (dans la playlist) de chaque élément de la liste zappée. */
  constructor(
    private readonly numbers: readonly number[],
    private current: number,
  ) {
    this.count = numbers.length;
    if (this.count <= 0) throw new Error('Aucune chaîne');
    this.current = Math.min(Math.max(0, current), this.count - 1);
  }

  get index(): number {
    return this.current;
  }

  /** Numéro en cours de saisie ('' si aucun). */
  get pendingNumber(): string {
    return this.digits;
  }

  /** Chaîne suivante, en revenant à la première après la dernière. */
  next(): number {
    this.current = (this.current + 1) % this.count;
    return this.current;
  }

  previous(): number {
    this.current = (this.current - 1 + this.count) % this.count;
    return this.current;
  }

  /** Ajoute un chiffre au numéro en cours de saisie. */
  typeDigit(digit: number): string {
    if (this.digits.length >= MAX_DIGITS) this.digits = '';
    this.digits = (this.digits + String(digit)).replace(/^0+(?=\d)/, '');
    return this.digits;
  }

  cancelNumber(): void {
    this.digits = '';
  }

  /**
   * Valide le numéro saisi : renvoie l'index de la chaîne portant ce numéro, ou undefined
   * s'il n'est pas dans la liste zappée (la chaîne courante ne change pas).
   */
  commitNumber(): number | undefined {
    const number = Number(this.digits);
    this.digits = '';
    const index = this.numbers.indexOf(number);
    if (index < 0) return undefined;
    this.current = index;
    return this.current;
  }
}
