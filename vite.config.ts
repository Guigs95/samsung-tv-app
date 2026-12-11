import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

/** Version de l'app : package.json fait foi, elle est reportée dans config.xml et affichée dans Réglages. */
const version: string = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;

/** Copie les fichiers Tizen à la racine de dist/ pour l'empaquetage .wgt, avec la version à jour. */
function copyTizenFiles(): Plugin {
  return {
    name: 'copy-tizen-files',
    apply: 'build',
    closeBundle() {
      const outDir = resolve(root, 'dist');
      mkdirSync(outDir, { recursive: true });
      const config = readFileSync(resolve(root, 'tizen', 'config.xml'), 'utf8');
      const withVersion = config.replace(/(<widget\b[^>]*\sversion=")[^"]*(")/, `$1${version}$2`);
      if (withVersion === config && !config.includes(`version="${version}"`)) {
        throw new Error('config.xml : attribut version introuvable sur <widget>');
      }
      writeFileSync(resolve(outDir, 'config.xml'), withVersion);
      copyFileSync(resolve(root, 'tizen', 'icon.png'), resolve(outDir, 'icon.png'));
    },
  };
}

// Une app Tizen est servie en file:// : les scripts type="module" (chargés en CORS) peuvent y être
// bloqués. On produit donc un bundle IIFE chargé par un <script defer> classique.
function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html.replace(/<script type="module" crossorigin src=/g, '<script defer src=')
        .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=');
    },
  };
}

// Proxy du serveur de dev : /__proxy/<schéma>/<hôte>/<chemin> relaie la requête côté Node, sans contrainte CORS.
// Le navigateur du Mac peut ainsi charger des playlists et des flux HLS qui refusent les requêtes cross-origin.
// N'existe qu'en dev (npm run dev) : sur la TV, l'app accède directement au réseau.
function devCorsProxy(): Plugin {
  return {
    name: 'dev-cors-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__proxy', async (req, res) => {
        // /__proxy/https/hôte/chemin?requête → https://hôte/chemin?requête
        // Cette forme garde les adresses relatives d'une playlist HLS derrière le proxy.
        const match = /^\/(https?)\/(.+)$/i.exec(req.url ?? '');
        if (!match) {
          res.statusCode = 400;
          res.end('Adresse attendue : /__proxy/https/hôte/chemin');
          return;
        }
        const target = `${match[1]}://${match[2]}`;
        try {
          // Relais en continu (segments vidéo) ; l'en-tête Range est transmis pour les MP4.
          const range = req.headers.range;
          const upstream = await fetch(target, { redirect: 'follow', headers: range ? { range } : {} });
          res.statusCode = upstream.status;
          // fetch décompresse le corps : la longueur d'origine n'est valable que sans content-encoding.
          const headers = ['content-type', 'content-range', 'accept-ranges'];
          if (!upstream.headers.get('content-encoding')) headers.push('content-length');
          for (const header of headers) {
            const value = upstream.headers.get(header);
            if (value) res.setHeader(header, value);
          }
          res.setHeader('access-control-allow-origin', '*');
          if (!upstream.body) {
            res.end();
            return;
          }
          const body = Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream);
          req.on('close', () => body.destroy());
          body.on('error', () => res.destroy());
          body.pipe(res);
        } catch (error) {
          res.statusCode = 502;
          res.end(`Proxy : ${String(error)}`);
        }
      });
    },
  };
}

// Guide XMLTV de démonstration pour les chaînes de tests/fixtures/sample.m3u, généré autour de
// l'heure courante : /__dev/guide.xml. N'existe qu'en dev.
function devGuide(): Plugin {
  const channels = ['demo1.fr', 'demo2.fr', 'info1.fr', 'sport1.fr'];
  const titles = ['Le journal', 'Magazine', 'Documentaire', 'Série', 'Film du soir', 'Débat'];
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';
  return {
    name: 'dev-guide',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/guide.xml', (_req, res) => {
        const hour = 3_600_000;
        const start = Math.floor(Date.now() / hour) * hour - 2 * hour;
        const parts = ['<?xml version="1.0" encoding="UTF-8"?>', '<tv>'];
        channels.forEach((id) => parts.push(`<channel id="${id}"><display-name>${id}</display-name></channel>`));
        channels.forEach((id, c) => {
          for (let i = 0; i < 12; i++) {
            const begin = start + i * hour;
            parts.push(
              `<programme start="${stamp(begin)}" stop="${stamp(begin + hour)}" channel="${id}">` +
                `<title>${titles[(i + c) % titles.length]} ${i + 1}</title>` +
                `<desc>Programme de démonstration n° ${i + 1} de ${id}.</desc></programme>`,
            );
          }
        });
        parts.push('</tv>');
        res.setHeader('content-type', 'application/xml; charset=utf-8');
        res.end(parts.join('\n'));
      });
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  // Chemins relatifs : un .wgt est servi depuis le dossier local de l'app, pas depuis "/".
  base: './',
  build: {
    // Samsung 65S95C (2023) : Tizen 7.0, moteur web Chromium 94.
    target: 'chrome94',
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
  plugins: [copyTizenFiles(), classicScript(), devCorsProxy(), devGuide()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
