# samsung-tv-app

Lecteur IPTV pour TV Samsung (Tizen), installé en mode développeur, sans passer par le store.

- Playlists **M3U / M3U8** chargées depuis une adresse, mises en cache sur la TV.
- Chaînes par **groupe**, **favoris** (touche rouge), **recherche**.
- Lecture plein écran avec le lecteur natif Samsung (HLS, MPEG-TS, MP4) : zapping P+/P−, saisie du numéro de chaîne, bandeau d'infos.
- **Guide des programmes** XMLTV (`.xml` ou `.xml.gz`) : programme en cours et suivant.
- Reprise de la dernière chaîne au démarrage (option).

TV cible : Samsung OLED 65S95C (2023, Tizen 7.0). Version : 1.0.0.
Plan de réalisation : [docs/PLAN.md](docs/PLAN.md) · Recette sur la TV : [docs/RECETTE.md](docs/RECETTE.md).

À utiliser uniquement avec des sources que vous avez le droit de regarder.

## Prérequis

- Node.js 22 (`nvm use` lit le fichier `.nvmrc`).
- Pour installer sur la TV : Tizen Studio avec *TV Extensions* et *Samsung Certificate Extension*, la TV en mode développeur et un profil de certificat Samsung (détails dans la phase 0 du plan).

## Installer sur la TV

1. Copier `.env.example` en `.env` et renseigner `TV_IP` et `TIZEN_PROFILE`.
2. Lancer :

```bash
npm run deploy
```

Cette commande vérifie les types, construit l'app (`dist/`), la signe en `build/IptvPlayer.wgt`, l'installe sur la TV et la lance.
`npm run package` s'arrête après la signature.

Après une mise à jour du firmware ou une réinitialisation de la TV, l'app peut disparaître : relancer `npm run deploy`.

## Utilisation à la télécommande

| Écran | Touches |
|---|---|
| Partout | Flèches et OK pour naviguer, Retour pour revenir ; Retour sur l'accueil propose de quitter |
| Réglages | OK sur un champ ouvre le clavier, Terminé charge la playlist ou le guide |
| Chaînes | ◀ ▶ entre groupes et chaînes, P+/P− par page, rouge = favori, ▲ en haut des groupes = recherche |
| Lecture | P+/P− ou ▲▼ changent de chaîne dans la liste d'origine, chiffres = numéro, OK = infos, rouge = favori, Lecture/Pause, Retour = liste |

## Développer dans le navigateur

```bash
nvm use
npm install
npm run dev
```

La télécommande se simule au clavier : flèches, Entrée, Échap ou Retour arrière = Retour, Page haut/bas = P+/P−, Espace = lecture/pause, `r` `g` `y` `b` = touches de couleur.

Pour essayer sans vraie playlist, saisissez dans Réglages :

- `http://localhost:5173/tests/fixtures/sample.m3u` : 13 chaînes fictives, pour la navigation ;
- `http://localhost:5173/tests/fixtures/test-streams.m3u` : flux HLS de test publics, pour la lecture et les erreurs ;
- guide : `http://localhost:5173/__dev/guide.xml`, généré autour de l'heure actuelle pour la playlist d'exemple.

En dev, playlists, guides et flux passent par un proxy du serveur Vite (`/__proxy/https/hôte/chemin`) qui contourne les blocages CORS du navigateur ; sur la TV, l'app y accède directement.
Dans le navigateur, seuls le HLS (via hls.js, chargé en dev uniquement) et le MP4 sont lisibles ; les flux MPEG-TS bruts ne le sont que sur la TV.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm test` | Tests unitaires (Vitest) |
| `npm run lint` | Lint (oxlint) |
| `npm run build` | Vérification des types + build TV dans `dist/` |
| `npm run package` | Build + paquet signé `build/IptvPlayer.wgt` |
| `npm run deploy` | Paquet + installation et lancement sur la TV |

La version se change dans `package.json` uniquement : elle est reportée dans `config.xml` au build.

## Organisation du code

| Dossier | Contenu |
|---|---|
| `src/platform/` | Télécommande, déclarations des API Tizen / Samsung |
| `src/iptv/` | Parseur M3U, chargement, catalogue (groupes, favoris, recherche), stockage local |
| `src/epg/` | Guide XMLTV : lecture en flux, rapprochement des chaînes, cache |
| `src/player/` | Lecteurs AVPlay (TV) et HTML5 (navigateur), logique de zapping |
| `src/ui/` | Écrans, navigation au focus, listes virtualisées |
| `tizen/` | `config.xml` et icône, copiés dans le paquet |
| `scripts/` | Signature et installation sur la TV |

Ne jamais commiter `.env`, le certificat (`.p12`) ni d'URL de playlist personnelle : le dépôt est public.
