import './styles.css';
import { exitApp, onKey, registerTvKeys } from './platform/keys';
import { ExitDialog } from './ui/exit-dialog';
import { createHomeScreen, type Section } from './ui/home';
import { createPlaceholderScreen } from './ui/placeholder';
import { ScreenStack } from './ui/screens';

const app = document.querySelector<HTMLDivElement>('#app')!;
const onTv = Boolean(window.tizen);

const exitDialog = new ExitDialog(exitApp);
const screens = new ScreenStack(app, () => exitDialog.open());

const SECTION_SCREENS: Record<Section, { title: string; message: string }> = {
  channels: { title: 'Chaînes', message: 'La liste des chaînes arrive en phase 5.' },
  favorites: { title: 'Favoris', message: 'Les favoris arrivent en phase 5.' },
  settings: { title: 'Réglages', message: "La saisie de l'URL de playlist arrive en phase 3." },
};

function openSection(section: Section): void {
  const { title, message } = SECTION_SCREENS[section];
  screens.push(createPlaceholderScreen(title, message, () => screens.pop()));
}

registerTvKeys();
screens.push(createHomeScreen(openSection, onTv));

onKey((key) => {
  if (exitDialog.handleKey(key)) return;
  screens.handleKey(key);
});
