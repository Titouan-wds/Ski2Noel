/* ============================================================
   Joueurs préidentifiés.

   MINIMISATION DES DONNÉES : aucun prénom n'est stocké en clair.
   Chaque joueur est identifié par `h`, l'empreinte FNV-1a (base 36)
   de son prénom normalisé (minuscules, sans accents, espaces retirés).
   Le prénom saisi à l'accueil est comparé par empreinte ; l'affichage
   (« Salut … ! ») utilise le texte saisi, pas une donnée stockée.

   photo : portrait dans avatars/ sous un nom de fichier neutre.
   giftSprite : optionnel, nom d'un set de sprites (dans js/sprites.js) qui
     remplace visuellement les cadeaux pour ce joueur (ex. 'ecuelles').
   monture : optionnel, nom d'un sprite animé (tableau de frames) qui
     remplace le traîneau pendant le vol (ex. 'rene').
   noBar : optionnel, true = entrée du bar refusée (moins de 18 ans) :
     le passage garanti contourne le chalet et toute entrée est écartée
     latéralement, sans chute ni fin de partie.
   look  : couleurs du skieur vu de dos sur la piste.
     hair   [base, ombre, reflet]      style  court | pique | queue |
     fleur  true = fleur dans les cheveux   boucle | milong | long | chien
     skin   [base, ombre]              top    [base, ombre]
     motif  sapins | flocons | leopard | montagnes | zigzag | homard | aucun
     scarf  [base, ombre]              pants  [base, ombre]
     ski    couleur des skis

   Pour ajouter un joueur : calculer l'empreinte de son prénom avec
   nameHash() (définie dans js/main.js, après normalisation par norm()),
   déposer son portrait sous un nom neutre (p8.png…) dans avatars/,
   puis ajouter une ligne ci-dessous.
   ============================================================ */
const PLAYERS = [
  { h: '19yzucx', photo: 'p1.png', monture: 'rene', noBar: true, look: {
    hair: ['#4a3128', '#33211d', '#6d4a3a'], style: 'queue', skin: ['#eeb18a', '#d18f6b'], eyes: '#6b412c',
    top: ['#d9a066', '#b97f4b'], motif: 'leopard', scarf: ['#d8322f', '#a11f2b'], pants: ['#34416e', '#252f54'], ski: '#d8322f' } },
  { h: 'i817be', photo: 'p2.png', look: {
    hair: ['#66503f', '#47372d', '#8a705a'], temples: '#8d8076', style: 'pique', skin: ['#e8a284', '#c98067'], eyes: '#5c88a8', beard: ['#a3938a', '#5e4e46'],
    top: ['#2f3b70', '#1f2850'], motif: 'flocons', scarf: ['#d8322f', '#a11f2b'], pants: ['#4d5560', '#363c46'], ski: '#f6c945' } },
  { h: '1umirh3', photo: 'p3.png', look: {
    hair: ['#7b4a30', '#583322', '#a86a43'], style: 'milong', skin: ['#e8a681', '#c98563'], eyes: '#6a4630',
    top: ['#b3298f', '#861c6c'], motif: 'zigzag', scarf: ['#2f9e5b', '#1d7043'], pants: ['#2c2f45', '#1f2133'], ski: '#2fa7b0' } },
  { h: '1xwyzsu', photo: 'p4.png', look: {
    hair: ['#4e3327', '#36231c', '#7a5036'], style: 'long', fleur: true, skin: ['#eeaa84', '#cf8a66'], eyes: '#7d8148',
    top: ['#f4f1ea', '#c3c6d2'], motif: 'homard', scarf: ['#d8322f', '#a11f2b'], pants: ['#3f6fa5', '#2c5180'], ski: '#ff7f6a' } },
  { h: '4wpkap', photo: 'p5.png', look: {
    hair: ['#7d5a3a', '#5d412a', '#a57d52'], style: 'court', skin: ['#eeb088', '#d08c67'], eyes: '#5f93b5',
    top: ['#f4f1ea', '#c3c6d2'], motif: 'sapins', scarf: ['#2f9e5b', '#1d7043'], pants: ['#8a3040', '#64202e'], ski: '#2f9e5b' } },
  { h: '1n73shj', photo: 'p6.png', giftSprite: 'ecuelles', look: {
    hair: ['#d3a05c', '#b07f43', '#ecca8b'], style: 'chien', skin: ['#ecca8b', '#cfa465'], eyes: '#2b1f22',
    top: ['#ecca8b', '#cfa465'], motif: 'aucun', scarf: ['#d8322f', '#a11f2b'], pants: ['#ecca8b', '#cfa465'], ski: '#7a4fb0' } },
  { h: '15gh1ed', photo: 'p7.png', look: {
    hair: ['#46332a', '#2f211d', '#6b5040'], style: 'boucle', skin: ['#e9aa84', '#c98663'], eyes: '#5d3d2b', beard: ['#9c7059', '#7f5746'],
    top: ['#4a7fae', '#356189'], motif: 'montagnes', scarf: ['#d8322f', '#a11f2b'], pants: ['#3c3f4d', '#292b37'], ski: '#e0a233' } },
];
