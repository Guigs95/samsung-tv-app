# Plan de réalisation — Lecteur vidéo / IPTV pour Samsung TV (Tizen)

## Objectif

Une application TV Samsung, installée en mode développeur (sans passer par le store), qui :

- charge une playlist IPTV au format **M3U / M3U8** (URL ou fichier) ;
- affiche les chaînes par groupe, avec recherche et favoris ;
- lit les flux (HLS, MPEG-TS, MP4) en plein écran avec le lecteur natif de la TV ;
- se pilote entièrement à la télécommande (flèches, OK, Retour, P+/P-, touches médias, touches de couleur).

À utiliser uniquement avec des sources que vous avez le droit de regarder.

## Choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Type d'app | Tizen **web app** (`.wgt`) | Format standard des apps TV Samsung |
| Livraison | Tout le code est empaqueté dans l'app | Fonctionne sans serveur. Chaque mise à jour se réinstalle depuis le Mac. |
| Stack | **Vite + TypeScript**, sans framework UI | Léger et rapide sur des TV peu puissantes |
| Lecture | API **`webapis.avplay`** sur la TV ; `<video>` + `hls.js` dans le navigateur pour le dev | AVPlay gère HLS/TS en matériel ; le fallback permet de développer sans TV |
| Stockage | `localStorage` | Playlist, favoris, dernière chaîne, réglages |
| Tests | **Vitest** | Parseur M3U, gestion du focus, logique de zapping |
| Packaging | CLI Tizen (`tizen build-web`, `tizen package`, `tizen install`) via des scripts npm | Un seul `npm run deploy` |

**Compatibilité navigateur :** chaque année de TV embarque une version différente de Chromium (Tizen 3.0 en 2017 ≈ Chromium 47, Tizen 5.5+ ≈ Chromium 69+). La cible de build Vite (`build.target`) et le besoin éventuel de `@vitejs/plugin-legacy` dépendent donc du modèle de la TV.

**TV cible : Samsung OLED 65S95C (TQ65S95CATXXC), modèle 2023 → Tizen 7.0, moteur web Chromium 94.** Les modules ES sont gérés : pas de `plugin-legacy`, `build.target: 'chrome94'`. `config.xml` déclare `required_version="6.0"`, compatible avec cette TV.

## Arborescence visée

```
samsung-tv-app/
├── tizen/
│   ├── config.xml        # manifeste Tizen (id, privilèges, version)
│   └── icon.png
├── src/
│   ├── main.ts           # démarrage, routage entre écrans
│   ├── platform/
│   │   ├── keys.ts       # codes touches télécommande + émulation clavier
│   │   ├── player.ts     # interface commune Player
│   │   ├── avplay.ts     # implémentation TV (webapis.avplay)
│   │   └── html5.ts      # implémentation navigateur (video + hls.js)
│   ├── iptv/
│   │   ├── m3u.ts        # parseur M3U (#EXTINF, tvg-*, group-title)
│   │   └── store.ts      # playlist, favoris, dernière chaîne
│   ├── ui/
│   │   ├── focus.ts      # navigation spatiale au focus
│   │   ├── channels.ts   # liste / grille des chaînes
│   │   ├── player-osd.ts # bandeau d'infos en lecture
│   │   └── settings.ts   # saisie de l'URL de playlist
│   └── styles.css
├── tests/
├── scripts/deploy.sh     # build → package → install sur la TV
├── .gitignore            # exclut certificats, .wgt, dist, .env
└── docs/PLAN.md
```

## Phases

### Phase 0 — Prérequis (à faire par vous)

- [ ] Installer **Tizen Studio**, puis, dans le Package Manager, les extensions *TV Extensions* **et** *Samsung Certificate Extension*. Sans la seconde, on ne peut pas créer de certificat Samsung.
- [ ] Noter le **modèle et l'année** de la TV (Paramètres → Assistance → À propos de ce téléviseur).
- [ ] Activer le **mode développeur** sur la TV : *Apps* → saisir `12345` → activer → IP du Mac → redémarrer la TV.
- [ ] Mettre la TV et le Mac sur le même réseau, puis connecter la TV : `sdb connect <IP_TV>` (ou via le Device Manager).
- [ ] Créer ensuite un **profil de certificat Samsung** dans le Certificate Manager : connexion avec votre compte Samsung. Le DUID de la TV est lu sur la TV connectée, d'où cet ordre.

Les outils `tizen` et `sdb` sont installés sous `~/tizen-studio/tools/` et ne sont pas dans le `PATH` : les scripts les appelleront par leur chemin complet.

**Terminé quand :** `sdb devices` liste la TV et le profil de certificat existe.

### Phase 1 — Socle du projet

- [x] Initialiser Vite + TypeScript + Vitest (lint ajouté en phase 7).
- [x] Configurer Vite avec **`base: './'`**. Sinon, les chemins absolus `/assets/...` ne se résolvent pas dans un `.wgt` et l'écran reste noir.
- [x] Régler `build.target: 'chrome94'` (TV 2023, Tizen 7.0). Les TV d'avant 2018 environ ne gèrent pas les modules ES et demanderaient `@vitejs/plugin-legacy` ; ce n'est pas le cas ici.
- [x] Ajouter `tizen/config.xml` : id d'app, privilèges `internet`, `tv.inputdevice` et `http://developer.samsung.com/privilege/avplay` (à confirmer dans la doc AVPlay), entrée `<access origin="*" subdomains="true"/>` pour autoriser les requêtes réseau, profil `tv-samsung`.
- [x] Faire copier dans `dist/` les fichiers Tizen à chaque build.
- [x] Ajouter les scripts npm : `dev`, `build`, `test`, `package` (→ `.wgt` signé), `deploy` (install + lancement sur la TV).
- [x] Ajouter un `.gitignore` qui exclut `*.p12`, `*.wgt`, `dist/`, `.env`, `.buildResult/`.
- [x] Construire une page « Hello TV ».
- [ ] L'installer sur la TV (attend les prérequis de la phase 0).

Le build produit un script classique (IIFE, `<script defer>`) plutôt qu'un module ES : une app Tizen est servie en `file://`, où les modules peuvent être bloqués.

**Terminé quand :** l'app apparaît dans la liste des apps de la TV et s'ouvre.

### Phase 2 — Télécommande et navigation

- [x] `keys.ts` : enregistrer les touches avec `tizen.tvinputdevice.registerKey` (MediaPlayPause, ChannelUp/Down, ColorF0Red…, chiffres) et associer les touches clavier équivalentes pour le navigateur.
- [x] `focus.ts` : navigation spatiale (haut/bas/gauche/droite) entre éléments `data-focusable`, avec un focus bien visible à 3 m. Préférence forte pour le voisin aligné sur la même ligne ou colonne.
- [x] Gérer la touche **Retour** via une pile d'écrans (`screens.ts`) : fermer l'écran courant, ou, sur l'accueil, ouvrir la boîte « Quitter l'application ? » (« Annuler » par défaut).
- [ ] Valider sur la TV (attend la phase 0).

**Terminé quand :** on navigue dans une grille de test à la télécommande et au clavier. Validé au clavier dans le navigateur.

### Phase 3 — Playlist IPTV

- [x] `m3u.ts` : parser `#EXTM3U` (dont `url-tvg`), `#EXTINF` (`tvg-id`, `tvg-name`, `tvg-logo`, `group-title`), `#EXTGRP`, les URL, les lignes vides, le BOM et les fins de ligne Windows. Les lignes qui ne sont pas des adresses de flux sont ignorées, ce qui fait rejeter une page HTML d'erreur.
- [x] Tester le parseur avec Vitest sur une fixture (`tests/fixtures/sample.m3u`) et des cas tordus (virgules dans les attributs et les noms, logos non http).
- [x] Écran **Réglages** : saisie de l'URL de playlist (OK ouvre le clavier virtuel ; Terminé/Entrée charge), retour d'erreur lisible, chaînes et groupes chargés.
- [x] Ajouter un **proxy dans le serveur de dev Vite** (`/__proxy?url=…`). Dans le navigateur du Mac, la plupart des playlists et flux IPTV sont bloqués par CORS. Sur la TV, le problème ne se pose pas : l'entrée `<access>` suffit.
- [x] `store.ts` : mettre en cache la playlist, les favoris et la dernière chaîne regardée. Une playlist trop grosse pour le cache est retéléchargée au lancement.
- [x] Liste simple des chaînes par groupe (300 premières) et raccourcis sur l'accueil ; la vraie interface arrive en phase 5.
- [ ] Tester avec une vraie playlist et sur la TV (clavier virtuel Samsung).

Le proxy de dev met la réponse entière en mémoire : il convient aux playlists, mais devra relayer les flux en continu pour la phase 4.

**Terminé quand :** une playlist M3U réelle est chargée et ses chaînes listées. Validé dans le navigateur avec la fixture.

### Phase 4 — Lecteur

- [x] Interface `Player` (`src/player/player.ts`) : `open(url)`, `togglePause()`, `stop()`, `suspend()`/`resume()`, `destroy()`, événements d'état et d'erreur. Le lecteur est choisi selon la plateforme.
- [x] `avplay.ts` : implémentation TV (prepareAsync, plein écran en letterbox, `suspend`/`restore` quand l'app passe en arrière-plan, chargement en retard ignoré). Les trois points obligatoires sont en place :
  - `index.html` charge `<script src="$WEBAPIS/webapis/webapis.js"></script>`, et cette ligne traverse le build Vite intacte ;
  - la vidéo s'affiche dans un élément `<object type="application/avplayer">` ;
  - le plan vidéo est **derrière** la page web : `html`, `body` et l'écran de lecture deviennent transparents (classe `is-playing`).
- [x] `html5.ts` : implémentation navigateur avec `hls.js` (HLS) et `<video>` (MP4). Les flux MPEG-TS bruts affichent « lisible sur la TV uniquement ».
- [x] Proxy de dev en flux continu, sous la forme `/__proxy/https/hôte/chemin`, pour que les adresses relatives des playlists HLS restent derrière le proxy.
- [x] Zapping avec **P+/P-** et haut/bas en plein écran (le flux ne s'ouvre qu'à la chaîne où l'on s'arrête), saisie directe d'un numéro de chaîne.
- [x] Bandeau d'infos (OSD) : numéro, logo, nom, groupe, état du chargement ; il se masque tout seul pendant la lecture, OK l'affiche ou le masque.
- [x] Gestion des erreurs : flux mort, format non supporté → message dans le bandeau ; on peut zapper ou revenir avec Retour.
- [ ] Valider sur la TV : AVPlay, HLS et MPEG-TS réels, mise en veille et reprise.

Le bundle pèse ~600 kB à cause de hls.js, inutile sur la TV. Ce n'est pas gênant (l'app est stockée sur la TV), mais on pourra l'exclure du build TV plus tard.

**Terminé quand :** on zappe entre plusieurs chaînes HLS et TS sur la TV sans plantage. Validé dans le navigateur avec des flux HLS de test publics.

### Phase 5 — Interface des chaînes

- [x] Écran **Chaînes** (`channels-screen.ts`) : colonne des groupes (Favoris, Toutes les chaînes, puis les groupes de la playlist, avec compteurs) et chaînes du groupe sélectionné. ◀ ▶ passent d'une colonne à l'autre, P+/P− défilent par page.
- [x] **Favoris** : touche rouge sur une chaîne, dans la liste ou en lecture ; étoile dans la liste, groupe « Favoris » en premier, tuiles « Vos favoris » sur l'accueil.
- [x] **Recherche** par nom, sans tenir compte des accents ni de l'ordre des mots : ▲ en haut des groupes, OK ouvre le clavier, un groupe « Recherche » apparaît.
- [x] Le zapping parcourt la liste d'où l'on vient (groupe, favoris, recherche) ; un numéro tapé est cherché dans cette liste.
- [x] Reprise automatique de la dernière chaîne au lancement (option dans Réglages, désactivée par défaut).
- [x] Performance : listes virtualisées (`virtual-list.ts`), une vingtaine de lignes dans le DOM quelle que soit la taille de la playlist.
- [ ] Valider la fluidité sur la TV.

**Terminé quand :** une playlist de plusieurs milliers de chaînes reste fluide à la télécommande. Mesuré dans le navigateur sur 10 000 chaînes et 200 groupes : moins de 0,1 ms par déplacement.

### Phase 6 — Guide des programmes

- [x] Charger un **EPG XMLTV** : adresse saisie dans Réglages, sinon celle déclarée par la playlist (`url-tvg`). Fichiers `.xml` ou compressés `.xml.gz` (gzip détecté aux premiers octets).
- [x] Lecture **en flux** (`src/epg/xmltv.ts`) : le fichier est traité morceau par morceau, sans DOM ni texte complet en mémoire. Seuls sont gardés les programmes des chaînes de la playlist, de −2 h à +24 h.
- [x] Rapprochement des chaînes par `tvg-id`, sinon par nom (sans accents, ponctuation ni mention HD/FHD/4K).
- [x] Programme en cours sous chaque chaîne de la liste ; dans le bandeau de lecture : titre, horaires, barre d'avancement, résumé et programme suivant.
- [x] Cache local du guide, rechargé en arrière-plan au-delà de 6 h ou quand la playlist change. En cas d'échec en arrière-plan, l'app fonctionne sans guide.
- [x] Guide de démonstration en dev : `http://localhost:5173/__dev/guide.xml`, généré autour de l'heure actuelle pour la playlist d'exemple.
- [ ] Tester avec un vrai guide volumineux sur la TV (temps de chargement, mémoire, taille du cache).

### Phase 7 — Finitions et livraison

- [x] Version **1.0.0** : `package.json` fait foi, reportée automatiquement dans `config.xml` au build et affichée dans Réglages.
- [x] Écran de démarrage (dans `index.html`, visible avant le chargement du script) ; messages de perte et de retour du réseau.
- [x] Build TV allégé : hls.js n'est chargé qu'en dev, le bundle de production passe de ~600 kB à ~44 kB.
- [x] Lint avec **oxlint** (`npm run lint`). typescript-eslint ne prend pas encore en charge TypeScript 7.
- [x] Checklist de recette sur la TV : [docs/RECETTE.md](RECETTE.md).
- [x] `README.md` : prérequis, développement, installation sur la TV, réinstallation après une mise à jour du firmware.
- [ ] Dérouler la recette sur la TV.
- [ ] Remplacer l'icône provisoire par une icône définitive.
- [ ] Tag `v1.0.0` une fois la recette passée.

## Questions ouvertes

1. ~~Modèle et année de la TV ?~~ Réglé : 65S95C, 2023, Tizen 7.0 (voir « Choix techniques »).
2. **Source de la playlist :** une URL fixe, ou plusieurs playlists à gérer ?
3. **EPG** (phase 6) : utile tout de suite ou plus tard ?
4. **Dépôt public :** ne jamais y commiter d'URL de playlist personnelle ni d'identifiants. Ils restent uniquement sur la TV, saisis dans les réglages.
