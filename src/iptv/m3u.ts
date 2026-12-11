// Parseur de playlists IPTV au format M3U / M3U8 étendu.

export interface Channel {
  /** Position dans la playlist, à partir de 1 (sert de numéro de chaîne). */
  number: number;
  name: string;
  url: string;
  group: string;
  logo?: string;
  /** Identifiant EPG (attribut tvg-id). */
  tvgId?: string;
}

export interface Playlist {
  channels: Channel[];
  /** Groupes dans l'ordre de première apparition. */
  groups: string[];
  /** URL de guide des programmes déclarée dans l'en-tête (url-tvg / x-tvg-url). */
  epgUrl?: string;
}

export class M3uError extends Error {
  override name = 'M3uError';
}

export const DEFAULT_GROUP = 'Sans groupe';

/** Adresse de flux : schéma suivi de « :// » (http, https, rtmp, udp…). */
const STREAM_URL = /^[a-z][a-z0-9+.-]*:\/\//i;

const ATTRIBUTE = /([\w-]+)\s*=\s*"([^"]*)"/g;

function parseAttributes(text: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [, key, value] of text.matchAll(ATTRIBUTE)) {
    attributes[key.toLowerCase()] = value.trim();
  }
  return attributes;
}

/** Index de la première virgule hors guillemets : elle sépare les attributs du nom affiché. */
function titleSeparator(text: string): number {
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) return i;
  }
  return -1;
}

interface PendingInfo {
  name: string;
  attributes: Record<string, string>;
  group?: string;
}

function parseExtInf(line: string): PendingInfo {
  const body = line.slice('#EXTINF:'.length);
  const comma = titleSeparator(body);
  const head = comma < 0 ? body : body.slice(0, comma);
  const name = comma < 0 ? '' : body.slice(comma + 1).trim();
  return { name, attributes: parseAttributes(head) };
}

function isHttpUrl(value: string | undefined): value is string {
  return !!value && /^https?:\/\//i.test(value);
}

export function parseM3u(text: string): Playlist {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const channels: Channel[] = [];
  const groups: string[] = [];
  const seenGroups = new Set<string>();
  let epgUrl: string | undefined;
  let pending: PendingInfo | null = null;
  let sawHeader = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXTM3U')) {
      sawHeader = true;
      const attributes = parseAttributes(line);
      const epg = (attributes['url-tvg'] ?? attributes['x-tvg-url'])?.split(',')[0]?.trim();
      if (isHttpUrl(epg)) epgUrl = epg;
      continue;
    }
    if (line.startsWith('#EXTINF:')) {
      pending = parseExtInf(line);
      continue;
    }
    if (line.startsWith('#EXTGRP:')) {
      if (pending) pending.group = line.slice('#EXTGRP:'.length).trim();
      continue;
    }
    if (line.startsWith('#')) continue; // #EXTVLCOPT, #KODIPROP, commentaires…
    if (!STREAM_URL.test(line)) continue; // texte parasite (page HTML d'erreur…)

    const attributes = pending?.attributes ?? {};
    const group = attributes['group-title'] || pending?.group || DEFAULT_GROUP;
    const name = pending?.name || attributes['tvg-name'] || line;
    const logo = attributes['tvg-logo'];

    channels.push({
      number: channels.length + 1,
      name,
      url: line,
      group,
      ...(isHttpUrl(logo) ? { logo } : {}),
      ...(attributes['tvg-id'] ? { tvgId: attributes['tvg-id'] } : {}),
    });
    if (!seenGroups.has(group)) {
      seenGroups.add(group);
      groups.push(group);
    }
    pending = null;
  }

  if (channels.length === 0) {
    throw new M3uError(
      sawHeader ? 'La playlist ne contient aucune chaîne.' : "Ce fichier n'est pas une playlist M3U.",
    );
  }
  return { channels, groups, ...(epgUrl ? { epgUrl } : {}) };
}
