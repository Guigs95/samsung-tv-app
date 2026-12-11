// Logique de zapping, indépendante de l'affichage : chaîne courante, P+/P-, saisie d'un numéro.

export const NUMBER_ENTRY_DELAY_MS = 1500;
const MAX_DIGITS = 5;

export class Zapper {
  private digits = '';

  constructor(
    private readonly count: number,
    private current: number,
  ) {
    if (count <= 0) throw new Error('Aucune chaîne');
    this.current = Math.min(Math.max(0, current), count - 1);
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
   * Valide le numéro saisi : renvoie l'index de la chaîne, ou undefined
   * si le numéro n'existe pas (la chaîne courante ne change pas).
   */
  commitNumber(): number | undefined {
    const number = Number(this.digits);
    this.digits = '';
    if (!Number.isInteger(number) || number < 1 || number > this.count) return undefined;
    this.current = number - 1;
    return this.current;
  }
}
