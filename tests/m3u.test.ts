import { describe, expect, it } from 'vitest';
import { DEFAULT_GROUP, M3uError, parseM3u } from '../src/iptv/m3u';
import sample from './fixtures/sample.m3u?raw';

describe('parseM3u', () => {
  it('lit les chaînes, leurs attributs et leur numéro', () => {
    const { channels } = parseM3u(sample);
    expect(channels).toHaveLength(13);
    expect(channels[0]).toEqual({
      number: 1,
      name: 'Démo 1 HD',
      url: 'https://streams.example.com/demo1/index.m3u8',
      group: 'Généralistes',
      logo: 'https://logos.example.com/demo1.png',
      tvgId: 'demo1.fr',
    });
    expect(channels[3]).toMatchObject({ number: 4, name: 'Info 2', url: 'http://streams.example.com/info2.ts' });
  });

  it('liste les groupes dans leur ordre d\'apparition', () => {
    expect(parseM3u(sample).groups).toEqual([
      'Généralistes', 'Info', 'Sport', 'Jeunesse', 'Musique', 'Cinéma', 'Documentaires', 'Régions', DEFAULT_GROUP,
    ]);
  });

  it("lit l'URL du guide des programmes dans l'en-tête", () => {
    expect(parseM3u(sample).epgUrl).toBe('https://epg.example.com/guide.xml');
  });

  it('ignore les lignes #EXTVLCOPT entre #EXTINF et l\'URL', () => {
    expect(parseM3u(sample).channels[2]).toMatchObject({ name: 'Info en continu', url: 'https://streams.example.com/info1/index.m3u8' });
  });

  it('gère les fins de ligne Windows, le BOM et les lignes vides', () => {
    const text = '﻿#EXTM3U\r\n\r\n#EXTINF:-1 group-title="A",Une\r\nhttp://a/1\r\n';
    expect(parseM3u(text).channels).toEqual([{ number: 1, name: 'Une', url: 'http://a/1', group: 'A' }]);
  });

  it('accepte une virgule dans un attribut et dans le nom', () => {
    const text = '#EXTM3U\n#EXTINF:-1 group-title="Films, séries",Paris, la nuit\nhttp://a/1';
    expect(parseM3u(text).channels[0]).toMatchObject({ group: 'Films, séries', name: 'Paris, la nuit' });
  });

  it('utilise #EXTGRP quand group-title est absent', () => {
    const text = '#EXTM3U\n#EXTINF:-1,Une\n#EXTGRP:Divers\nhttp://a/1';
    expect(parseM3u(text).channels[0].group).toBe('Divers');
  });

  it('se rabat sur tvg-name puis sur l\'URL quand le nom manque', () => {
    const text = '#EXTM3U\n#EXTINF:-1 tvg-name="Nom TVG",\nhttp://a/1\nhttp://a/2';
    const { channels } = parseM3u(text);
    expect(channels[0].name).toBe('Nom TVG');
    expect(channels[1].name).toBe('http://a/2');
  });

  it('ignore les logos qui ne sont pas des URL http(s)', () => {
    const text = '#EXTM3U\n#EXTINF:-1 tvg-logo="javascript:alert(1)",X\nhttp://a/1';
    expect(parseM3u(text).channels[0].logo).toBeUndefined();
  });

  it('refuse un fichier sans chaîne', () => {
    expect(() => parseM3u('#EXTM3U\n')).toThrow(M3uError);
    expect(() => parseM3u('<html><body>404</body></html>')).toThrow("n'est pas une playlist");
  });
});
