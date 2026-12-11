import { describe, expect, it } from 'vitest';
import { Catalog, normalize } from '../src/iptv/catalog';
import { parseM3u } from '../src/iptv/m3u';
import sample from './fixtures/sample.m3u?raw';

const catalog = new Catalog(parseM3u(sample));
const none = new Set<string>();

describe('Catalog', () => {
  it('normalise sans accents ni majuscules', () => {
    expect(normalize('Télé Région Île')).toBe('tele region ile');
  });

  it('liste les groupes avec leurs compteurs, favoris et « toutes » en tête', () => {
    const groups = catalog.groups(none);
    expect(groups.slice(0, 3)).toEqual([
      { id: 'favorites', label: 'Favoris', count: 0 },
      { id: 'all', label: 'Toutes les chaînes', count: 13 },
      { id: 'group:Généralistes', label: 'Généralistes', count: 2 },
    ]);
  });

  it('donne les chaînes d\'un groupe dans l\'ordre de la playlist', () => {
    expect(catalog.channelsOf('group:Sport', none).map((c) => c.name)).toEqual(['Sport 1', 'Sport 2']);
  });

  it('retrouve les favoris par URL de flux', () => {
    const favorites = new Set(['https://streams.example.com/sport2/index.m3u8']);
    expect(catalog.channelsOf('favorites', favorites).map((c) => c.name)).toEqual(['Sport 2']);
    expect(catalog.groups(favorites)[0].count).toBe(1);
  });

  it('cherche sans tenir compte des accents ni de l\'ordre des mots', () => {
    expect(catalog.search('region').map((c) => c.name)).toEqual(['Région Ouest']);
    expect(catalog.search('hd demo').map((c) => c.name)).toEqual(['Démo 1 HD']);
    expect(catalog.search('   ')).toEqual([]);
  });

  it('ajoute une entrée Recherche quand une requête est saisie', () => {
    const groups = catalog.groups(none, 'sport');
    expect(groups[0]).toEqual({ id: 'search', label: 'Recherche « sport »', count: 2 });
    expect(catalog.channelsOf('search', none, 'sport')).toHaveLength(2);
  });

  it('reste rapide sur une grosse playlist', () => {
    const lines = ['#EXTM3U'];
    for (let i = 0; i < 20000; i++) lines.push(`#EXTINF:-1 group-title="G${i % 50}",Chaîne ${i}`, `http://s/${i}`);
    const big = new Catalog(parseM3u(lines.join('\n')));
    const start = performance.now();
    big.groups(none);
    big.search('chaine 1999');
    big.channelsOf('group:G7', none);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
