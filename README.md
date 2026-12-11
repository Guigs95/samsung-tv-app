# samsung-tv-app

Lecteur IPTV (playlists M3U) pour TV Samsung sous Tizen, installé en mode développeur.
Plan de réalisation : [docs/PLAN.md](docs/PLAN.md).

TV cible : Samsung OLED 65S95C (2023, Tizen 7.0).

## Prérequis

- Node.js 22 (`nvm use` lit le fichier `.nvmrc`).
- Pour installer sur la TV : Tizen Studio avec *TV Extensions* et *Samsung Certificate Extension*, la TV en mode développeur et un profil de certificat Samsung (détails dans la phase 0 du plan).

## Développer dans le navigateur

```bash
nvm use
npm install
npm run dev
```

Pour essayer sans vraie playlist, saisissez dans Réglages l'une de ces adresses :

- `http://localhost:5173/tests/fixtures/sample.m3u` : 13 chaînes fictives, pour tester la navigation ;
- `http://localhost:5173/tests/fixtures/test-streams.m3u` : flux HLS de test publics, pour tester la lecture et les erreurs.

Pour le guide des programmes, saisissez dans Réglages `http://localhost:5173/__dev/guide.xml` : un guide de démonstration pour la playlist d'exemple, généré autour de l'heure actuelle.

En dev, playlists, guides et flux passent par un proxy du serveur Vite (`/__proxy/https/hôte/chemin`) qui contourne les blocages CORS du navigateur ; sur la TV, l'app y accède directement.
Dans le navigateur, seuls le HLS et le MP4 sont lisibles ; les flux MPEG-TS bruts (`.ts`) ne le sont que sur la TV.

Dans l'écran Chaînes : ◀ ▶ passent des groupes aux chaînes, P+/P− (Page haut/bas) défilent par page, rouge (`r`) ajoute ou retire un favori, ▲ en haut des groupes mène à la recherche.

En lecture : P+/P− ou ▲▼ changent de chaîne dans la liste d'origine, les chiffres tapent un numéro, OK affiche les infos, rouge gère le favori, Espace met en pause, Retour revient à la liste.

La télécommande se simule au clavier : flèches, Entrée, Échap ou Retour arrière = Retour, Page haut/bas = chaîne +/−, Espace = lecture/pause, `r` `g` `y` `b` = touches de couleur.

## Installer sur la TV

1. Copier `.env.example` en `.env` et renseigner `TV_IP` et `TIZEN_PROFILE`.
2. Lancer :

```bash
npm run deploy
```

Cette commande construit l'app (`dist/`), la signe en `build/IptvPlayer.wgt`, l'installe sur la TV et la lance.
`npm run package` s'arrête après la signature.

Après une mise à jour du firmware ou une réinitialisation de la TV, l'app peut disparaître : relancer `npm run deploy`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm test` | Tests unitaires (Vitest) |
| `npm run build` | Vérification des types + build dans `dist/` |
| `npm run package` | Build + paquet signé `build/IptvPlayer.wgt` |
| `npm run deploy` | Paquet + installation et lancement sur la TV |

Ne jamais commiter `.env`, le certificat (`.p12`) ni d'URL de playlist personnelle : le dépôt est public.
