import type { Channel } from '../iptv/m3u';
import { escapeHtml } from './dom';

/** Logo de la chaîne, ou ses initiales si elle n'en a pas (ou si l'image ne charge pas). */
export function channelLogo(channel: Channel): string {
  const initials = escapeHtml(channel.name.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 2).toUpperCase() || '?');
  const fallback = `<span class="logo-fallback">${initials}</span>`;
  if (!channel.logo) return `<span class="logo">${fallback}</span>`;
  return `<span class="logo" data-initials="${initials}"><img src="${escapeHtml(channel.logo)}" alt="" loading="lazy" /></span>`;
}

/** Remplace par les initiales tout logo qui ne se charge pas (à appeler une fois au démarrage). */
export function installLogoFallback(): void {
  document.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      const logo = img.closest<HTMLElement>('.logo[data-initials]');
      if (!logo) return;
      const fallback = document.createElement('span');
      fallback.className = 'logo-fallback';
      fallback.textContent = logo.dataset.initials ?? '?';
      img.replaceWith(fallback);
    },
    true, // l'événement error des images ne remonte pas : on l'écoute en phase de capture
  );
}
