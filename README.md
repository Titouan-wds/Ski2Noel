# Ski de Noël

Jeu de ski en pixel art, jouable dans le navigateur et hébergé sur GitHub Pages.
Chacun écrit son prénom, retrouve son skieur et descend la piste le plus loin
possible. Le fonctionnement est inspiré de *Subway Surfers*.

> **Confidentialité** : la page est en `noindex, nofollow` et un `robots.txt`
> interdit l'indexation. Les prénoms ne sont jamais stockés en clair dans le
> code : seuls des empreintes (hash) sont conservées dans `js/players.js`.
> Les records restent sur l'appareil de chaque joueur (`localStorage`).

## Comment on joue

Une seule commande : **gauche / droite**, sur 6 colonnes.

| | Téléphone | Clavier |
|---|---|---|
| Changer de colonne | un glissé du doigt = une colonne (lever le doigt entre deux), ou toucher un côté de l'écran | `←` `→` ou `Q` `D` |
| Pause | bouton en haut à gauche | `P` ou `Échap` |
| Rejouer | bouton | `Entrée` |

- **Pistes** : la pente se raidit tous les 500 m, et le parcours avec.

| Distance | Piste | Vitesse | Ce qui s'ajoute |
|---|---|---|---|
| 0 m | verte | 16 m/s | rangées larges, tremplins |
| 500 m | bleue | 19,5 m/s | couloirs de chalets |
| 1 000 m | rouge | 23,5 m/s | dameuses, passages de 2 colonnes |
| 1 500 m | noire | 27,5 m/s | plus de dameuses et de barrages |
| 2 000 m | hors-piste | 31 m/s | puis +1,5 m/s tous les 500 m, jusqu'à 40 |

- **Obstacles** : sapins, bonshommes de neige, rochers, barrières, longs chalets et
  dameuses qui remontent la piste. Il reste toujours un passage, et les cadeaux le montrent.
- **Tremplins** : ils font sauter tout seuls par-dessus un barrage. On peut aussi le contourner.
- **Choc de face** : c'est la chute. **Choc de côté** : on trébuche et le yéti se rapproche ;
  un deuxième choc de côté pendant qu'il est là, et il nous attrape.
- **Cadeaux** : +25 points chacun (multipliés), et ils s'ajoutent à la réserve.
  50 cadeaux permettent de continuer après une chute, puis 100, puis 200...
- **Bonus** : aimant à cadeaux, score doublé, boule à neige (pare un choc),
  traîneau du Père Noël (on survole la piste).
- **Bar** : un chalet de 3 colonnes à traverser (ou à éviter), rempli de cadeaux. On en
  ressort avec le vertige pendant 10 secondes : le skieur tangue, dépasse ses virages
  et hoquette, ce qui le décale parfois d'une colonne (jamais vers un obstacle).
- **Voilier** : on embarque en le touchant. Pendant 5 secondes il détruit tout sur son
  passage et on ne peut pas tomber.
- **Missions** : trois à la fois. Chaque série terminée augmente le multiplicateur de score.

Les records, la réserve et les missions sont enregistrés **sur l'appareil**, par joueur.
Ils ne sont pas partagés entre les appareils.

## Joueurs

L'accueil ne propose que la saisie d'un prénom. Le prénom est comparé par
**empreinte** (hash FNV-1a du prénom normalisé) aux entrées de `js/players.js` :
aucun prénom n'apparaît en clair dans le code. Un prénom inconnu ne peut pas jouer.
L'affichage (« Salut … ! ») réutilise le texte saisi.

Pour ajouter un joueur :
1. déposer son portrait carré en pixel art dans `avatars/` sous un nom neutre (`p8.png`…) ;
2. calculer `nameHash(norm(prénom))` (fonctions dans `js/main.js`) ;
3. copier une ligne de `js/players.js` et renseigner `h` (empreinte), `photo` et `look`.
4. options visuelles par joueur (toujours clés par empreinte) : `giftSprite`
   (set de sprites de `js/sprites.js` remplaçant les cadeaux, ex. `ecuelles`)
   et `monture` (sprite animé remplaçant le traîneau pendant le vol, ex. `rene`).
   Les textes d'interface (« cadeaux » → « croquettes », toast du bonus) suivent
   automatiquement la variante choisie.
   `noBar: true` refuse l'entrée du bar (moins de 18 ans) : le passage garanti
   contourne le chalet, toute entrée est écartée latéralement **sans chute ni
   fin de partie**, et un toast l'annonce.

## Régler la difficulté

Dans `js/game.js` :

- `LEVELS` : vitesse (`v`), complexité (`d`) et espacement (`ease`) de chaque piste
- `LEVEL_L` : longueur d'une piste, en mètres
- `_next()` : temps laissé entre deux rangées ; `0.42` = réaction, `0.3` = temps par colonne à traverser
- `SWIPE` dans `_bindInput()` : longueur de glissé qui déclenche un virage
- `DUR` : durée des bonus, du voilier et du vertige, en secondes
- `nextBar`, `nextBoat` : distance entre deux bars et entre deux voiliers

## Tester chez soi

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Aucune dépendance ni étape de construction. Une mise à jour de la branche `main`
met le jeu en ligne. Après une modification, augmenter le numéro `?v=10` dans `index.html`
pour que les téléphones chargent la nouvelle version.

## Fichiers

```
index.html        écrans (+ meta robots noindex)
robots.txt        interdiction d'indexation
css/style.css     habillage
js/players.js     empreintes des joueurs + couleurs de leur skieur
js/sprites.js     dessins en pixel art
js/audio.js       sons et musique
js/game.js        moteur : caméra, parcours, collisions, rendu
js/main.js        identification par empreinte, missions, records
avatars/          portraits (fichiers au nom neutre)
fonts/            police Press Start 2P (licence OFL)
```
