import { describe, expect, it } from 'vitest';
import { isHlsUrl, isRawTsUrl } from '../src/player/html5';

describe('détection du type de flux', () => {
  it('reconnaît le HLS', () => {
    expect(isHlsUrl('https://a/live/index.m3u8')).toBe(true);
    expect(isHlsUrl('https://a/live/index.m3u8?token=1')).toBe(true);
    expect(isHlsUrl('https://a/get.php?id=1&type=m3u8')).toBe(true);
    expect(isHlsUrl('https://a/film.mp4')).toBe(false);
  });

  it('reconnaît le MPEG-TS brut', () => {
    expect(isRawTsUrl('http://a/live/123.ts')).toBe(true);
    expect(isRawTsUrl('http://a/live/123.ts?x=1')).toBe(true);
    expect(isRawTsUrl('http://a/stats')).toBe(false);
  });
});
