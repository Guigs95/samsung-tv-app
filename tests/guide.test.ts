import { describe, expect, it } from 'vitest';
import { channelNameKey, Guide, GuideBuilder } from '../src/epg/guide';
import type { Channel } from '../src/iptv/m3u';

const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 11, 12);

const channel = (over: Partial<Channel>): Channel => ({ number: 1, name: 'X', url: 'http://s/x', group: 'G', ...over });

describe('channelNameKey', () => {
  it('ignore accents, casse, ponctuation et mentions de qualité', () => {
    expect(channelNameKey('Démo 1 HD')).toBe(channelNameKey('demo-1'));
    expect(channelNameKey('Info 24/7 FHD')).toBe('info247');
  });
});

describe('GuideBuilder et Guide', () => {
  const playlist = [
    channel({ number: 1, name: 'Démo 1 HD', tvgId: 'demo1.fr' }),
    channel({ number: 2, name: 'Info en continu', url: 'http://s/2' }), // pas de tvg-id : rapprochement par nom
    channel({ number: 3, name: 'Inconnue', url: 'http://s/3' }),
  ];

  function build() {
    const builder = new GuideBuilder(playlist, T0 - H, T0 + 6 * H);
    builder.addChannel({ id: 'info.xml', names: ['INFO EN CONTINU'] });
    builder.addChannel({ id: 'other', names: ['Autre chaîne'] });
    builder.addProgramme({ channel: 'demo1.fr', start: T0 + H, stop: T0 + 2 * H, title: 'Suivant' });
    builder.addProgramme({ channel: 'demo1.fr', start: T0, stop: T0 + H, title: 'En cours' });
    builder.addProgramme({ channel: 'demo1.fr', start: T0 - 5 * H, stop: T0 - 4 * H, title: 'Trop ancien' });
    builder.addProgramme({ channel: 'info.xml', start: T0 - H / 2, stop: T0 + H / 2, title: 'Flash' });
    builder.addProgramme({ channel: 'other', start: T0, stop: T0 + H, title: 'Hors playlist' });
    return builder.build();
  }

  it('ne garde que les chaînes de la playlist et la fenêtre de temps', () => {
    const guide = build();
    expect(guide.channelCount).toBe(2);
    expect(guide.programmeCount).toBe(3);
  });

  it('donne le programme en cours et le suivant, triés', () => {
    const { current, next } = build().nowNext(playlist[0], T0 + 10 * 60_000);
    expect(current?.title).toBe('En cours');
    expect(next?.title).toBe('Suivant');
  });

  it('rapproche par nom une chaîne sans tvg-id', () => {
    expect(build().nowNext(playlist[1], T0).current?.title).toBe('Flash');
  });

  it("ne renvoie rien pour une chaîne absente du guide ou entre deux programmes", () => {
    const guide = build();
    expect(guide.nowNext(playlist[2], T0)).toEqual({});
    expect(guide.nowNext(playlist[0], T0 + 3 * H)).toEqual({ current: undefined, next: undefined });
  });

  it('se sérialise pour le cache sans perte', () => {
    const guide = build();
    const restored = Guide.deserialize(JSON.parse(JSON.stringify(guide.serialize())));
    expect(restored.nowNext(playlist[1], T0)).toEqual(guide.nowNext(playlist[1], T0));
    expect(restored.programmeCount).toBe(3);
  });
});
