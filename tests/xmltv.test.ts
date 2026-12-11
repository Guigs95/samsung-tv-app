import { describe, expect, it } from 'vitest';
import { decodeEntities, parseXmltvTime, XmltvScanner, type Programme, type XmltvChannel } from '../src/epg/xmltv';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<tv generator-info-name="test">
  <channel id="demo1.fr">
    <display-name lang="fr">Démo 1</display-name>
    <display-name>Demo 1 HD</display-name>
  </channel>
  <channel id="info1.fr"><display-name>Info en continu</display-name></channel>
  <programme start="20261211140000 +0100" stop="20261211150000 +0100" channel="demo1.fr">
    <title lang="fr">Le journal &amp; la météo</title>
    <desc lang="fr">Toute l&apos;actualité &#233;crite.</desc>
  </programme>
  <programme start="20261211150000 +0100" stop="20261211163000 +0100" channel="demo1.fr">
    <title><![CDATA[Film <inédit>]]></title>
  </programme>
  <programme start="20261211140000 +0100" stop="20261211143000 +0100" channel="info1.fr">
    <title>Flash</title>
  </programme>
</tv>`;

function scan(chunks: string[]) {
  const channels: XmltvChannel[] = [];
  const programmes: Programme[] = [];
  const scanner = new XmltvScanner({ channel: (c) => channels.push(c), programme: (p) => programmes.push(p) });
  chunks.forEach((c) => scanner.push(c));
  scanner.end();
  return { channels, programmes };
}

describe('parseXmltvTime', () => {
  it('applique le décalage horaire', () => {
    expect(parseXmltvTime('20261211140000 +0100')).toBe(Date.UTC(2026, 11, 11, 13, 0, 0));
    expect(parseXmltvTime('20260701120000 -0430')).toBe(Date.UTC(2026, 6, 1, 16, 30, 0));
  });

  it("considère l'heure comme UTC sans décalage, et accepte l'absence de secondes", () => {
    expect(parseXmltvTime('202612111400')).toBe(Date.UTC(2026, 11, 11, 14, 0, 0));
  });

  it('renvoie NaN pour une date illisible', () => {
    expect(parseXmltvTime('demain')).toBeNaN();
  });
});

describe('decodeEntities', () => {
  it('décode les entités nommées, numériques et le CDATA', () => {
    expect(decodeEntities('A &amp; B &lt;3 &#233;t&#xE9;')).toBe('A & B <3 été');
    expect(decodeEntities('<![CDATA[x < y]]>')).toBe('x < y');
  });
});

describe('XmltvScanner', () => {
  it('lit les chaînes et les programmes', () => {
    const { channels, programmes } = scan([XML]);
    expect(channels).toEqual([
      { id: 'demo1.fr', names: ['Démo 1', 'Demo 1 HD'] },
      { id: 'info1.fr', names: ['Info en continu'] },
    ]);
    expect(programmes).toHaveLength(3);
    expect(programmes[0]).toEqual({
      channel: 'demo1.fr',
      start: Date.UTC(2026, 11, 11, 13),
      stop: Date.UTC(2026, 11, 11, 14),
      title: 'Le journal & la météo',
      desc: "Toute l'actualité écrite.",
    });
    expect(programmes[1].title).toBe('Film <inédit>');
  });

  it('donne le même résultat quel que soit le découpage en morceaux', () => {
    const whole = scan([XML]);
    for (const size of [1, 7, 64, 333]) {
      const chunks: string[] = [];
      for (let i = 0; i < XML.length; i += size) chunks.push(XML.slice(i, i + size));
      expect(scan(chunks)).toEqual(whole);
    }
  });

  it('ignore les programmes sans titre ou sans date', () => {
    const { programmes } = scan([
      '<tv><programme channel="a" start="x"><title>T</title></programme>',
      '<programme channel="a" start="20260101000000"></programme></tv>',
    ]);
    expect(programmes).toEqual([]);
  });

  it('traite un gros guide en temps linéaire', () => {
    const parts = ['<tv>'];
    for (let i = 0; i < 50_000; i++) {
      parts.push(`<programme start="20261211140000 +0000" stop="20261211150000 +0000" channel="c${i % 500}"><title>P${i}</title></programme>`);
    }
    parts.push('</tv>');
    const text = parts.join('\n');
    let count = 0;
    const scanner = new XmltvScanner({ programme: () => count++ });
    const startTime = performance.now();
    for (let i = 0; i < text.length; i += 65_536) scanner.push(text.slice(i, i + 65_536));
    scanner.end();
    expect(count).toBe(50_000);
    expect(performance.now() - startTime).toBeLessThan(1500);
  });
});
