// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  cachePlaylist, getCachedPlaylist, getFavorites, getLastChannel, getPlaylistUrl,
  setLastChannel, setPlaylistUrl, toggleFavorite,
} from '../src/iptv/store';

const playlist = {
  channels: [{ number: 1, name: 'Une', url: 'http://a/1', group: 'A' }],
  groups: ['A'],
};

describe('store', () => {
  beforeEach(() => localStorage.clear());

  it("mémorise l'URL et la playlist", () => {
    setPlaylistUrl('http://p/list.m3u');
    cachePlaylist({ url: 'http://p/list.m3u', loadedAt: 1, playlist });
    expect(getPlaylistUrl()).toBe('http://p/list.m3u');
    expect(getCachedPlaylist()?.playlist.channels[0].name).toBe('Une');
  });

  it('ignore un cache corrompu', () => {
    localStorage.setItem('iptv.playlist', '{pas du json');
    expect(getCachedPlaylist()).toBeUndefined();
  });

  it('ajoute puis retire un favori', () => {
    expect(toggleFavorite('http://a/1')).toBe(true);
    expect(getFavorites().has('http://a/1')).toBe(true);
    expect(toggleFavorite('http://a/1')).toBe(false);
    expect(getFavorites().size).toBe(0);
  });

  it('retient la dernière chaîne', () => {
    setLastChannel('http://a/1');
    expect(getLastChannel()).toBe('http://a/1');
  });
});
