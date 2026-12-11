// Lecture en flux d'un guide XMLTV : les fichiers font souvent des dizaines de Mo,
// on les traite morceau par morceau sans construire de DOM ni garder tout le texte.

export interface XmltvChannel {
  id: string;
  names: string[];
}

export interface Programme {
  channel: string;
  /** Début et fin en millisecondes (epoch). */
  start: number;
  stop: number;
  title: string;
  desc?: string;
}

const MAX_DESC = 400;

/** « 20261211140000 +0100 » → epoch ms. Sans décalage, l'heure est en UTC. */
export function parseXmltvTime(value: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-])?(\d{2})?(\d{2})?/.exec(value.trim());
  if (!m) return NaN;
  const [, y, mo, d, h, mi, s = '00', sign, oh = '00', om = '00'] = m;
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  const offset = sign ? (sign === '-' ? -1 : 1) * (+oh * 60 + +om) : 0;
  return utc - offset * 60_000;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
      }
      return ENTITIES[code.toLowerCase()] ?? whole;
    })
    .trim();
}

function attribute(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`).exec(tag) ?? new RegExp(`\\s${name}\\s*=\\s*'([^']*)'`).exec(tag);
  return m ? decodeEntities(m[1]) : undefined;
}

function firstText(element: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(element);
  return m ? decodeEntities(m[1]) : undefined;
}

export interface XmltvHandlers {
  channel?(channel: XmltvChannel): void;
  programme?(programme: Programme): void;
}

export class XmltvScanner {
  private buffer = '';

  constructor(private readonly handlers: XmltvHandlers) {}

  push(text: string): void {
    this.buffer += text;
    this.drain();
  }

  end(): void {
    this.drain();
    this.buffer = '';
  }

  private drain(): void {
    const buffer = this.buffer;
    let pos = 0;
    // Positions des prochains éléments, recalculées seulement quand on les consomme (parcours linéaire).
    let nextChannel = findTag(buffer, '<channel', pos);
    let nextProgramme = findTag(buffer, '<programme', pos);
    let keepFrom = -1;

    while (nextChannel >= 0 || nextProgramme >= 0) {
      const isChannel = nextProgramme < 0 || (nextChannel >= 0 && nextChannel < nextProgramme);
      const start = isChannel ? nextChannel : nextProgramme;
      const close = isChannel ? '</channel>' : '</programme>';
      const end = buffer.indexOf(close, start);
      if (end < 0) {
        keepFrom = start; // élément incomplet : on attend la suite
        break;
      }
      const element = buffer.slice(start, end + close.length);
      if (isChannel) this.onChannel(element);
      else this.onProgramme(element);
      pos = end + close.length;
      if (isChannel) {
        nextChannel = findTag(buffer, '<channel', pos);
        if (nextProgramme >= 0 && nextProgramme < pos) nextProgramme = findTag(buffer, '<programme', pos);
      } else {
        nextProgramme = findTag(buffer, '<programme', pos);
        if (nextChannel >= 0 && nextChannel < pos) nextChannel = findTag(buffer, '<channel', pos);
      }
    }

    if (keepFrom < 0) {
      // Rien d'incomplet : on ne garde qu'une éventuelle balise coupée en fin de morceau.
      const lastTag = buffer.lastIndexOf('<');
      keepFrom = lastTag >= pos ? lastTag : buffer.length;
    }
    this.buffer = buffer.slice(keepFrom);
  }

  private onChannel(element: string): void {
    const open = element.slice(0, element.indexOf('>') + 1);
    const id = attribute(open, 'id');
    if (!id || !this.handlers.channel) return;
    const names = [...element.matchAll(/<display-name(?:\s[^>]*)?>([\s\S]*?)<\/display-name>/g)].map((m) =>
      decodeEntities(m[1]),
    );
    this.handlers.channel({ id, names });
  }

  private onProgramme(element: string): void {
    if (!this.handlers.programme) return;
    const open = element.slice(0, element.indexOf('>') + 1);
    const channel = attribute(open, 'channel');
    const start = parseXmltvTime(attribute(open, 'start') ?? '');
    const stop = parseXmltvTime(attribute(open, 'stop') ?? '');
    const title = firstText(element, 'title');
    if (!channel || !title || !Number.isFinite(start)) return;
    const desc = firstText(element, 'desc');
    this.handlers.programme({
      channel,
      start,
      stop: Number.isFinite(stop) ? stop : start,
      title,
      ...(desc ? { desc: desc.length > MAX_DESC ? `${desc.slice(0, MAX_DESC - 1)}…` : desc } : {}),
    });
  }
}

/** Début de balise exacte (« <channel » mais pas « <channels »). */
function findTag(text: string, tag: string, from: number): number {
  let index = text.indexOf(tag, from);
  while (index >= 0) {
    const next = text[index + tag.length];
    if (next === undefined || next === ' ' || next === '>' || next === '\n' || next === '\t' || next === '\r') {
      return index;
    }
    index = text.indexOf(tag, index + tag.length);
  }
  return -1;
}
