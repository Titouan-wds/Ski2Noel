# Portraits des joueurs

Portraits carré en pixel art, nommés de façon neutre : `p1.png` … `p7.png`.

Pour ajouter un joueur :
1. dépose son portrait ici sous un nom neutre (ex. `p8.png`) ;
2. calcule l'empreinte de son prénom avec `nameHash(norm(prénom))`
   (fonctions définies dans `js/main.js`) ;
3. ajoute une ligne dans `js/players.js` : `{ h: '<empreinte>', photo: 'p8.png', look: { … } }`.

Aucun prénom n'est stocké dans le code : seule l'empreinte est conservée.
