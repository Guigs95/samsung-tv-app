import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

// Fichiers propres à Tizen, copiés à la racine de dist/ pour l'empaquetage .wgt.
const TIZEN_FILES = ['config.xml', 'icon.png'];

function copyTizenFiles(): Plugin {
  return {
    name: 'copy-tizen-files',
    apply: 'build',
    closeBundle() {
      const outDir = resolve(root, 'dist');
      mkdirSync(outDir, { recursive: true });
      for (const file of TIZEN_FILES) {
        copyFileSync(resolve(root, 'tizen', file), resolve(outDir, file));
      }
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

export default defineConfig({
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
  plugins: [copyTizenFiles(), classicScript()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
