import { describe, expect, it } from 'vitest';
import { readGuide } from '../src/epg/loader';
import type { Channel } from '../src/iptv/m3u';

const NOW = Date.UTC(2026, 11, 11, 13, 30);
const XML = `<?xml version="1.0"?><tv>
<channel id="a"><display-name>A</display-name></channel>
<programme start="20261211130000 +0000" stop="20261211140000 +0000" channel="a"><title>Midi</title></programme>
</tv>`;
const channels: Channel[] = [{ number: 1, name: 'A', url: 'http://s/a', group: 'G', tvgId: 'a' }];

function streamOf(bytes: Uint8Array, chunk = 16): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, (offset += chunk)));
    },
  });
}

async function gzip(text: string): Promise<Uint8Array> {
  const compressed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(compressed).arrayBuffer());
}

describe('readGuide', () => {
  it('lit un guide XMLTV en clair', async () => {
    const guide = await readGuide(streamOf(new TextEncoder().encode(XML)), channels, NOW);
    expect(guide.nowNext(channels[0], NOW).current?.title).toBe('Midi');
  });

  it('détecte et décompresse un guide gzip', async () => {
    const guide = await readGuide(streamOf(await gzip(XML)), channels, NOW);
    expect(guide.programmeCount).toBe(1);
  });

  it('refuse un fichier qui n\'est pas du XMLTV', async () => {
    await expect(readGuide(streamOf(new TextEncoder().encode('<html>404</html>')), channels, NOW)).rejects.toThrow(
      "n'est pas un guide XMLTV",
    );
  });
});
