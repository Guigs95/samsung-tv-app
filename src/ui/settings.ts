import type { Guide } from '../epg/guide';
import { guideErrorMessage } from '../epg/loader';
import type { GuideRefresh } from '../epg/service';
import { errorMessage, loadPlaylist } from '../iptv/loader';
import type { Playlist } from '../iptv/m3u';
import { getResumeOnStart, setEpgUrl, setResumeOnStart } from '../iptv/store';
import type { Key } from '../platform/keys';
import { escapeHtml, html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';

export function describePlaylist(playlist: Playlist): string {
  const channels = playlist.channels.length;
  const groups = playlist.groups.length;
  return `${channels} chaîne${channels > 1 ? 's' : ''} dans ${groups} groupe${groups > 1 ? 's' : ''}`;
}

export function describeGuide(guide: Guide): string {
  const channels = guide.channelCount;
  return `programmes de ${channels} chaîne${channels > 1 ? 's' : ''}`;
}

interface SettingsOptions {
  url?: string;
  playlist?: Playlist;
  onLoaded(playlist: Playlist): void;
  /** Adresse du guide saisie par l'utilisateur. */
  epgUrl?: string;
  /** Guide actuellement chargé. */
  guide?: Guide;
  onLoadGuide(url: string): Promise<GuideRefresh>;
}

type Kind = 'info' | 'error' | 'success';

/** Écran Réglages : adresse de la playlist, adresse du guide, reprise au démarrage. */
export function createSettingsScreen(options: SettingsOptions): Screen {
  const { url, playlist, onLoaded, epgUrl, guide, onLoadGuide } = options;
  const el = html(`
    <section class="screen settings">
      <h1>Réglages</h1>

      <label class="field-label" for="playlist-url">Adresse de la playlist M3U</label>
      <div class="field-row">
        <input id="playlist-url" class="input" type="url" data-focusable data-submit="playlist"
               placeholder="https://…/playlist.m3u" autocomplete="off" spellcheck="false"
               value="${escapeHtml(url ?? '')}" />
        <button type="button" class="button" data-focusable data-action="playlist">Charger</button>
      </div>
      <p class="settings-status" role="status" data-status="playlist"></p>

      <label class="field-label" for="epg-url">Adresse du guide des programmes (XMLTV, facultatif)</label>
      <div class="field-row">
        <input id="epg-url" class="input" type="url" data-focusable data-submit="guide"
               autocomplete="off" spellcheck="false" value="${escapeHtml(epgUrl ?? '')}" />
        <button type="button" class="button" data-focusable data-action="guide">Charger</button>
      </div>
      <p class="settings-status" role="status" data-status="guide"></p>

      <div class="settings-actions">
        <button type="button" class="button" data-focusable data-action="resume"></button>
      </div>
      <p class="hint">OK sur un champ ouvre le clavier ; Terminé ou Entrée valide et charge.</p>
      <p class="hint app-version">IPTV Player ${escapeHtml(__APP_VERSION__)}</p>
    </section>
  `);

  const playlistInput = el.querySelector<HTMLInputElement>('#playlist-url')!;
  const epgInput = el.querySelector<HTMLInputElement>('#epg-url')!;
  const resumeButton = el.querySelector<HTMLButtonElement>('[data-action="resume"]')!;
  const busy = new Set<string>();
  let currentPlaylist = playlist;

  function setStatus(which: 'playlist' | 'guide', text: string, kind: Kind = 'info'): void {
    const status = el.querySelector<HTMLElement>(`[data-status="${which}"]`)!;
    status.textContent = text;
    status.dataset.kind = kind;
  }

  function updateEpgPlaceholder(): void {
    epgInput.placeholder = currentPlaylist?.epgUrl
      ? `Par défaut : ${currentPlaylist.epgUrl}`
      : 'https://…/guide.xml ou .xml.gz';
  }

  async function run(which: 'playlist' | 'guide', task: () => Promise<void>): Promise<void> {
    if (busy.has(which)) return;
    busy.add(which);
    el.querySelector<HTMLButtonElement>(`[data-action="${which}"]`)!.disabled = true;
    try {
      await task();
    } finally {
      busy.delete(which);
      el.querySelector<HTMLButtonElement>(`[data-action="${which}"]`)!.disabled = false;
    }
  }

  const loadPlaylistAction = () =>
    run('playlist', async () => {
      setStatus('playlist', 'Chargement…');
      try {
        const result = await loadPlaylist(playlistInput.value);
        playlistInput.value = playlistInput.value.trim();
        currentPlaylist = result.playlist;
        updateEpgPlaceholder();
        setStatus(
          'playlist',
          `Playlist chargée : ${describePlaylist(result.playlist)}.` +
            (result.cached ? '' : ' Trop volumineuse pour le cache : elle sera retéléchargée au prochain lancement.'),
          'success',
        );
        onLoaded(result.playlist);
      } catch (error) {
        setStatus('playlist', errorMessage(error), 'error');
      }
    });

  const loadGuideAction = () =>
    run('guide', async () => {
      const typed = epgInput.value.trim();
      const target = typed || currentPlaylist?.epgUrl;
      setEpgUrl(typed);
      if (!target) {
        setStatus('guide', 'Saisissez l\'adresse d\'un guide XMLTV.', 'error');
        return;
      }
      if (!currentPlaylist) {
        setStatus('guide', 'Chargez d\'abord une playlist.', 'error');
        return;
      }
      setStatus('guide', 'Téléchargement du guide… (peut prendre une minute)');
      try {
        const result = await onLoadGuide(target);
        setStatus(
          'guide',
          `Guide chargé : ${describeGuide(result.guide)}.` +
            (result.cached ? '' : ' Trop volumineux pour le cache : il sera retéléchargé au prochain lancement.'),
          'success',
        );
      } catch (error) {
        setStatus('guide', guideErrorMessage(error), 'error');
      }
    });

  const actions: Record<string, () => void> = {
    playlist: () => void loadPlaylistAction(),
    guide: () => void loadGuideAction(),
    resume: () => {
      setResumeOnStart(!getResumeOnStart());
      renderResume();
    },
  };

  function renderResume(): void {
    resumeButton.textContent = `Reprendre la dernière chaîne au démarrage : ${getResumeOnStart() ? 'Oui' : 'Non'}`;
  }

  el.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement) {
      // OK sur un champ : vrai focus DOM, ce qui ouvre le clavier virtuel sur la TV.
      target.focus();
      target.setSelectionRange(target.value.length, target.value.length);
      return;
    }
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action) actions[action]?.();
  });

  if (playlist) setStatus('playlist', `Playlist actuelle : ${describePlaylist(playlist)}.`);
  if (guide) setStatus('guide', `Guide actuel : ${describeGuide(guide)}.`);
  updateEpgPlaceholder();
  renderResume();

  return {
    el,
    focus: new FocusManager(el),
    onKey(key: Key) {
      const active = document.activeElement;
      if (!(active instanceof HTMLInputElement) || !el.contains(active)) return false;
      switch (key) {
        case 'Enter':
          active.blur();
          actions[active.dataset.submit ?? '']?.();
          return true;
        case 'Back':
          active.blur();
          return true;
        case 'Up':
        case 'Down':
          active.blur();
          return false; // la pile déplace ensuite le focus
        default:
          return true;
      }
    },
    dispose() {
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
  };
}
