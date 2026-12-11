import './styles.css';
import { exitApp, onKey, registerTvKeys } from './platform/keys';

// Écran « Hello TV » de la phase 1 : vérifie l'installation et la réception des touches.
// Remplacé par la vraie navigation en phase 2.

const app = document.querySelector<HTMLDivElement>('#app')!;
const onTv = Boolean(window.tizen);

app.innerHTML = `
  <main class="hello">
    <h1>IPTV Player</h1>
    <p>${onTv ? 'Lancé sur la TV Samsung' : 'Mode navigateur : flèches, Entrée, Échap = Retour'}</p>
    <div class="actions">
      <button type="button">Chaînes</button>
      <button type="button">Favoris</button>
      <button type="button">Réglages</button>
    </div>
    <div class="last-key">Dernière touche : <strong id="last-key">—</strong></div>
  </main>
`;

const buttons = [...app.querySelectorAll<HTMLButtonElement>('.actions button')];
const lastKey = app.querySelector<HTMLElement>('#last-key')!;
let focused = 0;

function render(): void {
  buttons.forEach((button, i) => button.classList.toggle('is-focused', i === focused));
}

registerTvKeys();
render();

onKey((key) => {
  lastKey.textContent = key;
  switch (key) {
    case 'Left':
      focused = Math.max(0, focused - 1);
      break;
    case 'Right':
      focused = Math.min(buttons.length - 1, focused + 1);
      break;
    case 'Enter':
      lastKey.textContent = `Entrée sur « ${buttons[focused].textContent} »`;
      break;
    case 'Back':
      exitApp();
      break;
  }
  render();
});
