# Revue stratégique du 26/12 — faut-il un virage ?

Demande de Cédric (26/12) : regarder si l'application doit prendre un virage,
tout changer, ou s'il lui manque des choses évidentes — avec les personas
qu'il faut, y compris de nouvelles.

Ce document n'est pas une revue globale (`/revue-globale` regarde la dette,
la sécurité, le poids). Il regarde **à quoi sert l'application pour quelqu'un
qui marche**, mesuré sur de vraies traces et sur quatre parcours simulés.

**Ce que ça vaut.** Les mesures de la partie 1 sont faites sur de vraies
sorties et le vrai réseau. Les quatre parcours de la partie 2 sont **joués par
des agents** : ils trouvent des défauts, ils ne remplacent pas une séance avec
une vraie personne (§10 de `CLAUDE.md`). Aucun lieu, aucune date de sortie
n'est écrit ici : seulement des agrégats.

## Le verdict en cinq lignes

1. **Ne pas tout changer.** Le moteur est juste, l'application tient hors
   ligne, l'import d'une archive de 150 activités prend moins de trois
   secondes. Rien de cela n'est à refaire.
2. **Un virage de mesure, oui** : Sentiers comptait le mauvais réseau. Sur de
   vraies sorties, quatre kilomètres marchés sur cinq n'étaient crédités nulle
   part. Le lot #909 en corrige la première moitié.
3. **Un virage de preuve, surtout** : cent PR fusionnées sans nouveauté
   visible, une trentaine de points en attente de Cédric, et toujours aucun
   utilisateur connu que lui.
4. **Une dépendance à lever** : le réseau compté vient en direct d'un serveur
   public qui met de vingt secondes à deux minutes, et qui refuse souvent.
5. **Quatre manques évidents**, tous vus par les personas : dire en une phrase
   à quoi sert l'application, faire entrer ses traces sans notice, trier le
   vélo de la marche, et traiter un GR comme un seul objet.

---

## 1. Ce que les vraies traces ont montré

Quarante sorties à pied récentes, importées telles quelles dans la zone
« Rhône + Métropole de Lyon ». Trente-deux tombent dans la zone ; elles font
340 km.

| Mesure                                                        | Résultat           |
| ------------------------------------------------------------- | ------------------ |
| Ce que le tableau de bord annonçait                           | 1,5 % de la zone   |
| Kilomètres crédités sur le réseau compté (relations OSM)      | 64 km              |
| Part des 340 km marchés qui longe ce réseau compté, à 50 m    | 21 % (19 % à 25 m) |
| Part qui longe le réseau du Département (PDIPR), à 50 m       | 69 % (66 % à 25 m) |
| Part qui longe l'un ou l'autre                                | 75 % (73 %)        |
| Part qui ne longe **que** le réseau du Département            | 54 % (53 %)        |
| Kilomètres du réseau du Département parcourus, moteur réel    | 146 km sur 5 164   |
| Les cinq « itinéraires les plus avancés »                     | cinq sans nom      |

Deux sorties rejouées à pleine résolution donnent le même écart : 5 % contre
100 %, et 12 % contre 93 %. Ce n'est donc pas un effet de la simplification
des traces.

**Ce que ça veut dire.** Dans ce département, quelqu'un qui marche sur des
chemins balisés marche surtout sur le réseau du Département, que
l'application dessinait en gris sans le compter (#87). Le nombre affiché —
1,5 % — était juste pour ce qu'il mesurait, et sans rapport avec ce que la
personne avait fait. Elle lisait « presque rien » après 340 km.

**Ce que ça ne dit pas.** Un seul marcheur, un seul département. La même
mesure reste à faire dans une zone sans réseau départemental embarqué, et
dans un département dont le jeu est de moins bonne qualité (Loiret,
Eure-et-Loir : voir les réserves de `core/pdipr.ts`).

Le lot #909 compte ce réseau **à part** : kilomètres parcourus, part du
réseau, trait foncé sur la carte. À part, parce que l'additionner au
pourcentage de la zone changerait ce que ce pourcentage mesure, et que ces
tronçons n'ont ni nom ni fiche : c'est une décision de produit, laissée à
Cédric (question 1 ci-dessous).

## 2. Quatre regards neufs

Quatre personas ajoutées à `docs/PERSONAS.md` le même jour. Chacune a parcouru
l'application servie en local, avec les vraies tuiles et de vraies données.

### Hugo — arrive par un lien, sur son téléphone, sans rien savoir

- La carte d'accueil est une notice de 113 mots ; aucune phrase ne dit ce
  qu'il va obtenir.
- La démonstration montre 55 boucles sur un timbre-poste ; le « parcouru » de
  la légende n'a pas la couleur de ce qu'il voit.
- Il vient de Strava : une seule mention grise, sous la ligne de flottaison,
  sans mode d'emploi.
- En cas de refus du serveur : « Réessayez dans 958 minutes », et le réseau de
  fond disparaît.
- À 0 %, le seul bouton proposé est « Enregistrer mon bilan en image ».

### Élodie — fait le GR 70 par tronçons, téléphone en poche

- Le GR arrive en dix morceaux nommés « Part 1 »… sans nom de ville, et **il
  manque deux tronçons** : ceux qu'OpenStreetMap range dans une relation de
  relations, que la requête ne déplie pas.
- Trois longueurs pour la même chose (zone, somme des fiches, étapes).
- Déclarer « du Puy à La Bastide » : une trentaine de touchers.
- Une seule erreur de position met la sortie en pause sans alerte, et rien ne
  garde l'écran allumé.
- Hors ligne, une randonnée emportée s'affiche sur fond blanc au zoom de
  marche (vu une fois, à reproduire).
- Changer d'appareil : un fichier à déplacer soi-même, rangé tout en bas des
  réglages.

Ce qui marche pour elle, et qu'il faut garder : l'enregistrement, la fiche
avec étapes et couchages, le rechargement hors ligne.

### Solène — dépose son archive Strava entière, sur son ordinateur

- L'archive se lit en 2,6 s, trois formats compris. C'est le meilleur moment
  du parcours.
- **Aucun tri par sport** : 1 700 km de vélo entrent avec la marche, et
  s'écartent un par un, sur des lignes qui portent un numéro de fichier. Le
  fichier de l'archive qui donne le sport, le nom et la date n'est pas lu.
- Un parcours planifié est importé comme une sortie.
- L'Isère rend 5 330 itinéraires dont 97 % sans nom ; le palmarès et « 183
  itinéraires bouclés » sont faits de miettes de moins d'un kilomètre.
- Les GR sont décochés par défaut.
- Rien ne dit où sont ses sorties quand elles tombent hors de la zone.

### Odile — responsable produit, n'a pas d'affection pour le projet

- Sur les cent dernières PR : environ 34 pour ajouter des départements, 26
  pour des retouches d'audit, 19 pour des revues, une dizaine pour l'outillage
  — et presque aucune nouveauté qu'un marcheur verrait.
- Une trentaine de points attendent Cédric : 21 issues `question`, et les
  validations humaines ouvertes depuis août (#14, #171, #173, #152, #2, #15).
- Aucun utilisateur connu autre que lui, aucun canal de retour, aucune mesure
  de succès.
- Son conseil : geler la routine des départements, les revues de passage et
  les textes que personne ne lit, et mettre l'application entre cinq paires de
  mains.

## 3. Le virage proposé

Trois mouvements, dans cet ordre.

### A. Compter ce qui est marché

1. Le réseau du Département compté à part — **fait** (#909).
2. Un palmarès et un « bouclé » qui ne retiennent que les itinéraires
   **nommés** : aujourd'hui ils récompensent des fragments.
3. Un GR vu comme un objet : tronçons dépliés, nommés par leurs villes, avec
   un total fait et restant.
4. Trier le sport à l'import, à partir de ce que l'archive dit déjà.

### B. Prouver l'usage avant d'ajouter

Rien de ce qui précède ne vaut une heure avec une vraie personne. Les
validations d'août sont le chemin critique, pas une formalité : tant qu'elles
n'ont pas eu lieu, chaque sprint améliore un produit que personne n'a essayé.
Cinq marcheurs, leur propre téléphone, leurs propres traces, sans aide.

Ce que ça suppose de livrer d'abord, et seulement ça : une phrase d'accueil
qui promet quelque chose, un chemin « je viens de Strava » pas à pas, et un
moyen de dire ce qui n'a pas marché.

### C. Ne plus dépendre d'un serveur public à l'exécution

Mesuré le 26/12 : 12 Mo et 19 s pour le Rhône, 41 Mo et 121 s pour l'Isère, et
des refus répétés selon le miroir. C'est le premier contact avec
l'application, et il échoue une fois sur plusieurs.

Les réseaux départementaux sont déjà embarqués comme fichiers ; les relations
de randonnée d'une zone pourraient l'être aussi, extraites chaque nuit par la
CI et servies comme le reste. La piste ne figure dans aucun document du
dépôt. **Elle n'est pas chiffrée** : poids par zone, fraîcheur acceptable,
taille totale à héberger restent à mesurer avant de décider (§2).

### Ce qu'il faudrait arrêter

- La routine qui ajoute un département par passage : dix-sept suffisent pour
  apprendre si quelqu'un s'en sert.
- Les retouches d'audit sans utilisateur derrière.
- Les revues de passage dont le produit est un document.

## 4. Le design : un audit et une proposition

Demandé par Cédric en cours de journée. Deux documents et une planche :

- `docs/AUDIT_DESIGN_UX_26_12.md` — quinze constats sur pièces, dix chantiers
  classés. Il ne refait pas l'audit du 02/12 : il le prolonge avec ce que les
  quatre parcours ont montré.
- `docs/PROPOSITION_DA_DS_26_12.md` — un parti pris, « Cartouche », et le
  design system qui va avec : une couleur par rôle, six paliers de texte au
  lieu de dix, quatre boutons, seize icônes dessinées, un composant d'avis,
  et douze lots de migration livrables un par un.
- `docs/design-26-12/maquette.html` — la planche : palette et contrastes
  calculés, composants, quatre écrans de téléphone et un écran d'ordinateur,
  chacun avec son « avant → après » et ce qui n'existe pas encore.

**Le parti pris en une phrase** : l'interface est la marge d'une carte — de
l'encre sur du papier, des filets, des chiffres — et la seule couleur vive
est celle du balisage. Le rouge, qui porte aujourd'hui cinq rôles (action,
GR, sélection, focus, erreur), est rendu au GR.

**Ce qui ne dépend pas de ce choix** et peut partir avant lui : l'accueil
(#914), le chiffre héros en kilomètres (#918), les noms lisibles (#910,
#911), la carte au téléphone (#919). Ce sont aussi les quatre premiers
chantiers du classement.

**Ce que ça vaut.** La planche est une maquette statique, rendue en image et
regardée, pas un prototype. Les cotes de l'audit sont lues sur des captures,
à dix pixels près. Rien n'a été vu au soleil, en thème sombre ni en gros
texte, et aucune vraie personne n'a donné son avis.

## 5. Plan de marche proposé

Dans l'ordre, un lot = une PR. Les tailles sont au jugé.

| Rang | Lot | Pourquoi maintenant | Attend Cédric ? |
| ---- | --- | ------------------- | --------------- |
| 1 | Réseau du Département compté à part (#909) | fusionné le 26/12 (#917) | la question 1 |
| 2 | Accueil : promesse, deux boutons, chemin « je viens de Strava » (#914) | premier contact, préalable aux séances | les textes |
| 3 | Archive : sport, nom et date lus ; parcours planifiés ignorés (#910) | rend l'import utilisable sans tri à la main | non |
| 4 | Palmarès et « bouclés » limités aux itinéraires nommés (#911) | le tableau de bord récompense des miettes | la règle |
| 5 | GR déplié et nommé par ses villes (#912) | la persona la plus évidente ne peut pas s'en servir | non |
| 6 | Enregistrement : erreur de position tolérée, écran maintenu (#913) | une sortie perdue ne se rattrape pas | le délai |
| 7 | Chiffre héros en kilomètres (#918) | dépend d'une somme à écrire dans `src/core` | le choix |
| 8 | Carte au téléphone : légende d'une ligne, crédit replié (#919) | deux tiers de la carte couverts | la licence |
| 9 | Jetons de rôle, icônes, composant d'avis (#732, #734, #728) | socle de la direction graphique | #733 |
| 10 | Mesurer les extraits de zone embarqués (#915) | une mesure, pas de code | oui |

**Entre le rang 2 et le rang 3 : cinq vraies personnes.** C'est le seul jalon
de ce plan qui ne se code pas, et celui dont tout le reste dépend.

## 6. Ce qui attend Cédric

1. **Le réseau du Département doit-il entrer dans le pourcentage de la
   zone ?** #909 le compte à part. L'y additionner ferait passer le Rhône, sans dédoublonner, de
   4 230 à plus de 9 000 km, et mélangerait des itinéraires nommés à des
   tronçons anonymes.
2. **Le libellé** « Réseau du Département » convient-il partout, y compris là
   où le jeu contient des chemins ruraux ou des voies non piétonnes (#857) ?
3. **Geler la routine des départements** jusqu'aux premières séances ?
4. **Qui sont les cinq personnes**, et quand ?
5. **Les extraits de zone embarqués** : faut-il chiffrer la piste ? (#915)
6. **La couleur de l'action** : l'encre, le rouge sous un jeton de rôle, ou
   le statu quo (#733).
7. **Le chiffre héros** : kilomètres marchés, kilomètres sur les itinéraires
   balisés, ou le pourcentage (#918).
8. **Une police embarquée** : non, pour les titres seulement, ou pour tout.

## 7. Ce que cette revue n'a pas fait

- Aucune séance avec une vraie personne.
- Aucune mesure hors du Rhône avec de vraies traces.
- La part du vélo dans un pourcentage : signalée, pas mesurée.
- Le fond blanc hors ligne : vu une fois, pas reproduit.
- Les deux tronçons manquants du GR 70 : constatés sur la carte, la cause
  (relation de relations non dépliée) est lue dans les données, pas prouvée
  par un test.
