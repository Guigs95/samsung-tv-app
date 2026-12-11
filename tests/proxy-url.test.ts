import { describe, expect, it } from 'vitest';
import { proxiedUrl } from '../src/iptv/loader';

const DEV = 'http://localhost:5173';

describe('proxiedUrl', () => {
  it('fait passer les adresses externes par le proxy', () => {
    expect(proxiedUrl('https://cdn.example.com/live/index.m3u8?t=1', DEV)).toBe(
      '/__proxy/https/cdn.example.com/live/index.m3u8?t=1',
    );
    expect(proxiedUrl('HTTP://cdn.example.com/a.ts', DEV)).toBe('/__proxy/http/cdn.example.com/a.ts');
  });

  it('laisse les adresses du serveur de dev', () => {
    expect(proxiedUrl(`${DEV}/__proxy/https/cdn/a.m3u8`, DEV)).toBe(`${DEV}/__proxy/https/cdn/a.m3u8`);
    expect(proxiedUrl(`${DEV}/tests/fixtures/sample.m3u`, DEV)).toBe(`${DEV}/tests/fixtures/sample.m3u`);
  });
});
