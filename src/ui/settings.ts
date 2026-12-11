import type { Key } from '../platform/keys';
import { errorMessage, loadPlaylist } from '../iptv/loader';
import { getResumeOnStart, setResumeOnStart } from '../iptv/store';
import type { Playlist } from '../iptv/m3u';
import { escapeHtml, html } from './dom';
import { FocusManager } from './focus';
import type { Screen } from './screens';

export function describePlaylist(playlist: Playlist): string {
  const channels = playlist.channels.length;
  const groups = playlist.groups.length;
  return `${channels} chaîne${channels > 1 ? 's' : ''} dans ${groups} groupe${groups > 1 ? 's' : ''}`;
}

interface SettingsOptions {
  url?: string;
  playlist?: Playlist;
  onLoaded(playlist: Playlist): void;
}

/** Écran Réglages : saisie de l'URL de playlist et chargement. */
export function createSettingsScreen({ url, playlist, onLoaded }: SettingsOptions): Screen {
  const el = html(`
    <section class="screen settings">
      <h1>Réglages</h1>
      <label class="field-label" for="playlist-url">Adresse de la playlist M3U</label>
      <input id="playlist-url" class="input" type="url" data-focusable
             placeholder="https://…/playlist.m3u" autocomplete="off" spellcheck="false"
             value="${escapeHtml(url ?? '')}" />
      <div class="settings-actions">
        <button type="button" class="button" data-focusable data-action="load">Charger la playlist</button>
      </div>
      <p class="settings-status" role="status" data-status></p>
      <p class="hint">OK sur le champ ouvre le clavier. Terminé ou Entrée valide et charge la playlist.</p>
      <div class="settings-actions">
        <button type="button" class="button" data-focusable data-action="resume"></button>
      </div>
    </section>
  `);

  const input = el.querySelector<HTMLInputElement>('input')!;
  const loadButton = el.querySelector<HTMLButtonElement>('[data-action="load"]')!;
  const status = el.querySelector<HTMLElement>('[data-status]')!;
  const focus = new FocusManager(el);
  let loading = false;

  function setStatus(text: string, kind: 'info' | 'error' | 'success' = 'info'): void {
    status.textContent = text;
    status.dataset.kind = kind;
  }

  if (playlist) setStatus(`Playlist actuelle : ${describePlaylist(playlist)}.`);

  async function load(): Promise<void> {
    if (loading) return;
    loading = true;
    loadButton.disabled = true;
    setStatus('Chargement…');
    try {
      const result = await loadPlaylist(input.value);
      input.value = input.value.trim();
      setStatus(
        `Playlist chargée : ${describePlaylist(result.playlist)}.` +
          (result.cached ? '' : ' Trop volumineuse pour le cache : elle sera retéléchargée au prochain lancement.'),
        'success',
      );
      onLoaded(result.playlist);
    } catch (error) {
      setStatus(errorMessage(error), 'error');
    } finally {
      loading = false;
      loadButton.disabled = false;
    }
  }

  // OK sur le champ : lui donner le vrai focus DOM, ce qui ouvre le clavier virtuel sur la TV.
  input.addEventListener('click', () => {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  });
  loadButton.addEventListener('click', () => void load());

  const resumeButton = el.querySelector<HTMLButtonElement>('[data-action="resume"]')!;
  const renderResume = () => {
    resumeButton.textContent = `Reprendre la dernière chaîne au démarrage : ${getResumeOnStart() ? 'Oui' : 'Non'}`;
  };
  resumeButton.addEventListener('click', () => {
    setResumeOnStart(!getResumeOnStart());
    renderResume();
  });
  renderResume();

  return {
    el,
    focus,
    onKey(key: Key) {
      if (document.activeElement !== input) return false;
      switch (key) {
        case 'Enter':
          input.blur();
          void load();
          return true;
        case 'Back':
          input.blur();
          return true;
        case 'Up':
        case 'Down':
          input.blur();
          return false; // la pile déplace ensuite le focus
        default:
          return true;
      }
    },
    dispose() {
      input.blur();
    },
  };
}
