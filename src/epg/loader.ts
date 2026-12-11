// Téléchargement d'un guide XMLTV (éventuellement compressé en .gz), lu en flux.
import { networkUrl, PlaylistLoadError } from '../iptv/loader';
import type { Channel } from '../iptv/m3u';
import { Guide, GuideBuilder } from './guide';
import { XmltvScanner } from './xmltv';

const TIMEOUT_MS = 120_000;
/** Fenêtre gardée en mémoire autour de maintenant. */
export const WINDOW_BEFORE_MS = 2 * 3_600_000;
export const WINDOW_AFTER_MS = 24 * 3_600_000;

export class GuideLoadError extends Error {
  override name = 'GuideLoadError';
}

function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/** Remet le premier morceau déjà lu devant le reste du flux. */
function prepend(first: Uint8Array, reader: ReadableStreamDefaultReader<Uint8Array>): ReadableStream<Uint8Array> {
  let sentFirst = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!sentFirst) {
        sentFirst = true;
        controller.enqueue(first);
        return;
      }
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

/** Lit un corps XMLTV (gzip détecté aux deux premiers octets) et construit le guide. */
export async function readGuide(body: ReadableStream<Uint8Array>, channels: Channel[], now = Date.now()): Promise<Guide> {
  const builder = new GuideBuilder(channels, now - WINDOW_BEFORE_MS, now + WINDOW_AFTER_MS);
  const scanner = new XmltvScanner({
    channel: (c) => builder.addChannel(c),
    programme: (p) => builder.addProgramme(p),
  });

  const rawReader = body.getReader();
  const first = await rawReader.read();
  if (first.done) throw new GuideLoadError('Le guide est vide.');
  let stream = prepend(first.value, rawReader);
  if (isGzip(first.value)) {
    if (typeof DecompressionStream === 'undefined') throw new GuideLoadError('Guide compressé non pris en charge.');
    stream = stream.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
  }

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let sawXml = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (!sawXml && /<tv[\s>]/.test(text)) sawXml = true;
    scanner.push(text);
  }
  scanner.push(decoder.decode());
  scanner.end();

  if (!sawXml) throw new GuideLoadError("Ce fichier n'est pas un guide XMLTV.");
  return builder.build();
}

export async function loadGuide(url: string, channels: Channel[]): Promise<Guide> {
  if (!/^https?:\/\/\S+$/i.test(url.trim())) {
    throw new GuideLoadError('Saisissez une adresse commençant par http:// ou https://.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(networkUrl(url.trim()), { signal: controller.signal });
    if (!response.ok) throw new GuideLoadError(`Le serveur du guide a répondu ${response.status}.`);
    if (!response.body) throw new GuideLoadError('Le guide est vide.');
    return await readGuide(response.body, channels);
  } catch (error) {
    if (error instanceof GuideLoadError || error instanceof PlaylistLoadError) throw error;
    if (controller.signal.aborted) throw new GuideLoadError('Délai dépassé : le guide est trop long à télécharger.');
    throw new GuideLoadError('Impossible de télécharger le guide. Vérifiez l\'adresse et la connexion.');
  } finally {
    clearTimeout(timer);
  }
}

export function guideErrorMessage(error: unknown): string {
  return error instanceof GuideLoadError ? error.message : 'Erreur inattendue lors du chargement du guide.';
}
