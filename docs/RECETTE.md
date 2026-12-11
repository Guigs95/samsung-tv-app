# Recette sur la TV

À dérouler sur la Samsung 65S95C après `npm run deploy`, avant de taguer une version.
Cocher chaque ligne ; noter l'anomalie à côté si elle échoue.

## Installation et démarrage

- [ ] L'app apparaît dans la liste des applications de la TV, avec son icône.
- [ ] Démarrage à froid : l'écran de démarrage s'affiche puis laisse place à l'accueil en moins de 3 s.
- [ ] La version affichée en bas des Réglages correspond à `package.json`.

## Télécommande

- [ ] Flèches et OK : navigation dans le menu, la grille de l'accueil, les Réglages.
- [ ] Retour ferme l'écran courant ; sur l'accueil, il ouvre « Quitter l'application ? » avec « Annuler » par défaut.
- [ ] « Quitter » ferme vraiment l'app.
- [ ] P+/P−, Lecture/Pause, touche rouge et chiffres sont bien reçus (aucun n'ouvre une fonction de la TV).

## Playlist

- [ ] OK sur le champ ouvre le clavier Samsung ; « Terminé » charge la playlist.
- [ ] Une vraie playlist se charge et affiche le bon nombre de chaînes et de groupes.
- [ ] Une adresse erronée affiche un message lisible ; la playlist précédente reste utilisable.
- [ ] Après redémarrage de l'app, la playlist est toujours là sans la recharger.

## Chaînes, favoris, recherche

- [ ] Écran Chaînes : défilement fluide dans le groupe le plus long, P+/P− par page.
- [ ] Touche rouge : la chaîne passe en favori (★), apparaît dans « Favoris » et sur l'accueil.
- [ ] Recherche : le clavier s'ouvre, les résultats s'affichent dans le groupe « Recherche ».

## Lecture

- [ ] Une chaîne HLS (`.m3u8`) démarre en moins de 5 s, image et son.
- [ ] Une chaîne MPEG-TS (`.ts`) démarre.
- [ ] Zapping rapide P+ ×5 : seule la dernière chaîne se charge, pas de plantage.
- [ ] Numéro tapé au clavier de la télécommande : bascule sur la bonne chaîne.
- [ ] Flux en panne : message dans le bandeau, on peut zapper ou revenir.
- [ ] Pause / reprise avec Lecture/Pause.
- [ ] Image en plein écran sans bandes inattendues (format respecté).

## Guide des programmes

- [ ] Le guide se charge depuis Réglages (indiquer sa taille et le temps de chargement).
- [ ] Programme en cours sous les chaînes, en cours / à suivre et avancement dans le bandeau.
- [ ] Après redémarrage, le guide est là sans retéléchargement.

## Robustesse

- [ ] Débrancher le réseau pendant la lecture : message « Connexion réseau perdue », pas de plantage ; rebrancher : « rétablie », la lecture repart en rezappant.
- [ ] Mise en veille de la TV pendant la lecture, puis rallumage : l'app reprend sans écran noir figé.
- [ ] Passer à une autre app (bouton Home) puis revenir : la lecture reprend.
- [ ] Option « Reprendre la dernière chaîne au démarrage » : relance bien la chaîne au démarrage suivant.

## Après une mise à jour du firmware

- [ ] Si l'app a disparu, `npm run deploy` la réinstalle ; playlist et favoris sont à recharger si le stockage a été effacé.
