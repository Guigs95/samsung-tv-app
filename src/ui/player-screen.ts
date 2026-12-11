import { formatRange, formatTime, progress } from '../epg/format';
import { getGuide, onGuideChange } from '../epg/state';
import type { Channel } from '../iptv/m3u';
import { toggleFavorite } from '../iptv/store';
import type { Key } from '../platform/keys';
import { createPlayer, type Player, type PlayerState } from '../player/player';
import { NUMBER_ENTRY_DELAY_MS, Zapper } from '../player/zapper';
import { channelLogo } from './channel-tile';
import { escapeHtml, html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';
import { toast } from './toast';

/** Délai avant d'ouvrir le flux quand on enchaîne P+/P- : on n'ouvre que la chaîne où l'on s'arrête. */
const ZAP_DELAY_MS = 400;
/** Durée d'affichage du bandeau d'infos pendant la lecture. */
const OSD_DURATION_MS = 4000;

const STATE_LABELS: Partial<Record<PlayerState, string>> = {
  loading: 'Chargement…',
  paused: 'En pause',
  ended: 'Fin du flux',
};

interface PlayerScreenOptions {
  channels: Channel[];
  startIndex: number;
  onClose(): void;
  onChannelOpened(channel: Channel): void;
}

/** Lecture plein écran avec bandeau d'infos, zapping P+/P- et saisie du numéro de chaîne. */
export function createPlayerScreen({ channels, startIndex, onClose, onChannelOpened }: PlayerScreenOptions): Screen {
  const el = html(`
    <section class="player-screen">
      <div class="number-entry" data-entry hidden></div>
      <div class="osd" data-osd>
        <div class="osd-channel" data-channel></div>
        <div class="osd-programme" data-programme></div>
        <div class="osd-state" data-state></div>
        <div class="osd-hint">P+/P− ou ▲▼ : changer de chaîne · OK : infos · Rouge : favori · Retour : liste</div>
      </div>
    </section>
  `);

  const osd = el.querySelector<HTMLElement>('[data-osd]')!;
  const channelInfo = el.querySelector<HTMLElement>('[data-channel]')!;
  const programmeInfo = el.querySelector<HTMLElement>('[data-programme]')!;
  const stateLine = el.querySelector<HTMLElement>('[data-state]')!;
  const entry = el.querySelector<HTMLElement>('[data-entry]')!;

  const zapper = new Zapper(channels.map((c) => c.number), startIndex);
  let state: PlayerState = 'idle';
  let errorMessage = '';
  let osdTimer: ReturnType<typeof setTimeout> | undefined;
  let zapTimer: ReturnType<typeof setTimeout> | undefined;
  let entryTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  const playerReady: Promise<Player> = createPlayer(el, {
    onState(next) {
      state = next;
      if (next !== 'error') errorMessage = '';
      renderState();
    },
    onError(message) {
      errorMessage = message;
      renderState();
    },
  });

  function renderChannel(): void {
    const channel = channels[zapper.index];
    channelInfo.innerHTML = `
      <span class="osd-number">${channel.number}</span>
      ${channelLogo(channel)}
      <span class="osd-text">
        <span class="osd-name">${escapeHtml(channel.name)}</span>
        <span class="osd-group">${escapeHtml(channel.group)}</span>
      </span>`;
  }

  /** Programme en cours (titre, horaires, avancement) et suivant, si le guide les connaît. */
  function renderProgramme(): void {
    const { current, next } = getGuide()?.nowNext(channels[zapper.index]) ?? {};
    if (!current && !next) {
      programmeInfo.innerHTML = '';
      return;
    }
    const now = current
      ? `<div class="programme-now">
          <span class="programme-title">${escapeHtml(current.title)}</span>
          <span class="programme-time">${formatRange(current)}</span>
        </div>
        <div class="programme-progress"><span style="width:${(progress(current) * 100).toFixed(1)}%"></span></div>
        ${current.desc ? `<p class="programme-desc">${escapeHtml(current.desc)}</p>` : ''}`
      : '';
    const after = next
      ? `<div class="programme-next">À suivre · ${formatTime(next.start)} · ${escapeHtml(next.title)}</div>`
      : '';
    programmeInfo.innerHTML = now + after;
  }

  function renderState(): void {
    const label = state === 'error' ? errorMessage || 'Lecture impossible.' : STATE_LABELS[state] ?? '';
    stateLine.textContent = label;
    stateLine.dataset.kind = state;
    // Le bandeau reste affiché tant que la chaîne charge, est en pause ou en erreur.
    if (state === 'playing') showOsd(true);
    else showOsd(false);
  }

  function showOsd(autoHide: boolean): void {
    if (osd.hidden) renderProgramme(); // met à jour l'avancement à chaque affichage
    osd.hidden = false;
    clearTimeout(osdTimer);
    if (autoHide) osdTimer = setTimeout(() => (osd.hidden = true), OSD_DURATION_MS);
  }

  async function openCurrent(): Promise<void> {
    const channel = channels[zapper.index];
    const player = await playerReady;
    if (disposed) return;
    onChannelOpened(channel);
    await player.open(channel.url);
  }

  /** Change de chaîne : bandeau tout de suite, flux après un court délai. */
  function zapTo(): void {
    renderChannel();
    renderProgramme();
    state = 'loading';
    errorMessage = '';
    renderState();
    clearTimeout(zapTimer);
    zapTimer = setTimeout(() => void openCurrent(), ZAP_DELAY_MS);
  }

  function typeDigit(digit: number): void {
    entry.textContent = zapper.typeDigit(digit);
    entry.hidden = false;
    clearTimeout(entryTimer);
    entryTimer = setTimeout(commitNumber, NUMBER_ENTRY_DELAY_MS);
  }

  function commitNumber(): void {
    clearTimeout(entryTimer);
    const typed = zapper.pendingNumber;
    entry.hidden = true;
    if (zapper.commitNumber() === undefined) toast(`Chaîne ${typed} introuvable.`);
    else zapTo();
  }

  function cancelNumber(): void {
    clearTimeout(entryTimer);
    zapper.cancelNumber();
    entry.hidden = true;
  }

  function onVisibilityChange(): void {
    void playerReady.then((player) => (document.hidden ? player.suspend() : player.resume()));
  }

  const stopGuideUpdates = onGuideChange(renderProgramme);
  document.documentElement.classList.add('is-playing');
  document.addEventListener('visibilitychange', onVisibilityChange);
  renderChannel();
  renderProgramme();
  void openCurrent();

  return {
    el,
    focus: new FocusManager(el),
    onKey(key: Key) {
      if (key.startsWith('Digit')) {
        typeDigit(Number(key.slice('Digit'.length)));
        return true;
      }
      switch (key) {
        case 'ChannelUp':
        case 'Up':
          cancelNumber();
          zapper.next();
          zapTo();
          return true;
        case 'ChannelDown':
        case 'Down':
          cancelNumber();
          zapper.previous();
          zapTo();
          return true;
        case 'Enter':
          if (zapper.pendingNumber) commitNumber();
          else if (osd.hidden) showOsd(state === 'playing');
          else osd.hidden = true;
          return true;
        case 'PlayPause':
        case 'Play':
        case 'Pause':
          void playerReady.then((player) => player.togglePause());
          return true;
        case 'Back':
          if (zapper.pendingNumber) cancelNumber();
          else onClose();
          return true;
        case 'Stop':
          onClose();
          return true;
        case 'Red': {
          const channel = channels[zapper.index];
          const added = toggleFavorite(channel.url);
          toast(added ? `${channel.name} ajoutée aux favoris.` : `${channel.name} retirée des favoris.`);
          return true;
        }
        default:
          return true; // le lecteur capte toutes les touches
      }
    },
    dispose() {
      disposed = true;
      stopGuideUpdates();
      clearTimeout(osdTimer);
      clearTimeout(zapTimer);
      clearTimeout(entryTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.documentElement.classList.remove('is-playing');
      void playerReady.then((player) => player.destroy());
    },
  };
}
