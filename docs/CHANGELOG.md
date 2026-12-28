# Changelog

Deux parties, et les quatre mêmes rubriques dans chacune.

- **Moteur** : ce qui calcule et nourrit — matching, complétion, données et
  sources.
- **Applicatif** : ce qu'on voit et manipule — écrans, commandes, textes.

Les rubriques :

- **Nouveautés — features** : ce qu'une personne peut faire ou voir de plus.
- **Nouveautés — enablers** : ce qui prépare une feature sans changer encore
  l'usage.
- **Bugs corrigés**
- **Nouveautés — technical enablers** : outillage, CI, tests, dette.

Chaque PR ajoute sa ligne, avec son numéro. L'historique commence au
23/12 : ce qui précède se lit dans les PR fusionnées.

À chaque release : `X.0.0` pour une refonte ou une rupture (données locales
comprises), `x.Y.0` pour une nouveauté visible, `x.y.Z` pour des corrections.
La section « Depuis » prend alors le numéro et la date, et les trois points
montrés dans l'application sont réécrits (`src/core/version.ts`).

## Depuis la 1.0.0

### Moteur

#### Nouveautés — enablers

- La boucle d'outils de Claude accepte un outil final, dont l'appel est la
  réponse.

### Applicatif

#### Nouveautés — features

- Demander une sortie à Claude : il cherche parmi les itinéraires publics de
  la zone et en propose jusqu'à trois.
- La bannière de mise à jour dit ce que la nouvelle version apporte.
- Sur iPhone, la marche à suivre pour installer l'application.

#### Bugs corrigés

- L'application installée ne cherchait pas de nouvelle version à la reprise.

#### Nouveautés — technical enablers

- Deux skills : audit de la PWA, ajout d'un outil Claude ; le contrôle réel
  éprouve aussi le guide.

## 1.0.0 — 28/12

### Moteur

#### Nouveautés — features

- Réseau PDIPR des Côtes-d'Armor en fond, avec sa zone (#888).
- Réseau PDIPR du Finistère en fond, avec sa zone (#902).
- Réseau PDIPR de la Loire-Atlantique en fond, avec sa zone (#1055).
- Réseau PDIPR du Maine-et-Loire en fond, avec sa zone (#1063).
- Réseau PDIPR d'Indre-et-Loire en fond, avec sa zone (#1063).
- Réseau PDIPR de l'Hérault en fond, avec sa zone (#1063).
- Réseau PDIPR de la Charente en fond, avec sa zone (#1063).
- Le réseau du Département est compté à part : ce que les traces en ont
  parcouru, en kilomètres, avec la règle d'appariement des itinéraires (#917).

#### Nouveautés — enablers

- Textes de la nuit : le découpage du GR 20 en étapes est écrit par Claude
  (#901), puis celui de trois parties du GR 70.

#### Bugs corrigés

- Une archive compressée (`.zip.gz`) s’ouvre, et un fichier compressé sans son
  extension dans une archive est lu, jusqu’à 64 Mo décompressés (#985).
- Export Strava : plus d’homonymes entre sorties, et un nom en cyrillique ou en
  japonais ne s’exporte plus en « itineraire » (#948).
- Un `.gpx.gz`, `.fit.gz` ou `.tcx.gz` déposé seul est lu, comme dans une
  archive (#976).
- Le total en kilomètres du bilan et des réseaux est la longueur réelle
  des chemins : il la dépassait jusqu'à +26 % sur un sentier en tronçons
  courts. Le parcouru en est la part que dit le pourcentage, lequel ne
  change pas (#966).
- Points d'intérêt : les couchages sont demandés à part (#906).
- Export Strava : les parcours planifiés du dossier `routes/` ne sont plus
  importés comme des sorties (#910, première partie).
- Un GR découpé en relations de relations arrive entier : la recherche
  « GR 34 » ne rendait rien, le GR 70 avait un trou de deux étapes, le GR 5
  six tronçons sur vingt-sept (#912).
- Les tronçons sans nom d'un réseau de sentiers sont rangés sous leur
  réseau : l'Isère passe de 5 346 « itinéraires » à 434 (#911, la cause).

#### Nouveautés — technical enablers

- Le tag et la release GitHub d'une version sont posés par la CI (#1064).
- Une garde compare la longueur dite par la fiche, la barre de réseau et le
  bilan (#742).

### Applicatif

#### Nouveautés — features

- Objectifs : pour une distance choisie, en aller-retour ou en traversée, la
  portion balisée qui fait le plus avancer, et ce qu’elle rapporte (#802).
- Une zone de la liste s'ouvre depuis un extrait servi par le site, refait
  chaque semaine, au lieu d'attendre un serveur OpenStreetMap ; « Actualiser
  les tracés » va toujours à la source (#915).
- Après un import, l'application dit ce qui a avancé sur la zone et mène à
  la progression ; les étoiles d'une sortie ont leur légende (#769).
- « Je l'ai déjà fait » se lit dans la liste, sur l'étape et sur le GR
  entier : les kilomètres déclarés y sont écrits à côté des mesurés, et ne
  comptent plus dans ce qui reste (#994).
- La fiche renvoie vers Suricate pour signaler un balisage effacé ou un
  danger (#800).
- Accueil : une phrase dit ce qu'on obtient, et « Ajouter mes sorties » mène
  droit à l'import, comme le bouton du tableau de bord (#914).
- Un GR découpé en tronçons tient en une ligne de la liste : kilomètres
  faits, ce qu'il en reste, et ses tronçons « Ville – Ville » dans l'ordre
  de la marche. Chercher « GR 5 » les retrouve même sans ce numéro (#912).
- Pendant une sortie enregistrée, l'écran ne s'éteint plus tout seul quand
  le navigateur l'accepte, et l'écran de la sortie dit s'il l'a accepté
  (#913).
- « Je viens de Strava » : le chemin pas à pas pour récupérer son archive,
  déplié là où l'on importe (#914).
- Tableau de bord : la distance de toutes les sorties
  passe devant le pourcentage de la zone (#918).
- Export Strava : les activités d'un autre sport (vélo, natation, ski
  alpin…) ne sont plus importées, et l'import dit combien, dans un cadre
  à part des erreurs (#910).
- La fiche du GR 20 montre, sous les étapes, un texte écrit la nuit par
  Claude, seulement si ses nombres s'y retrouvent (#947).
- Chaque grand pourcentage dit sa portée (#892).
- La fiche d'un itinéraire a une action en tête, l'emporter hors ligne ; les
  autres sont secondaires ou des liens (#735).
- Tableau de bord : une ligne « Réseau du Département », hors du pourcentage
  de la zone ; sur la carte, ce qui en est parcouru est un trait foncé, nommé
  par la légende (#917).
- La zone affichée et le compte de la liste sont annoncés aux lecteurs
  d'écran (#885).
- Tableau de bord sans sortie : le bouton propose « Ajouter mes sorties »
  au lieu d'un bilan en image vide (#914).
- Export Strava : les sorties reprennent le nom donné dans Strava, au lieu
  de leur numéro de fichier, et ce nom tient sur deux lignes (#910).
- Objectifs : ce qu'il reste à parcourir s'emporte en GPX, une trace par
  portion (#928).
- L'action, la sélection et les liens passent à l'encre ; le rouge est rendu
  au balisage des GR (#952, #965).
- Trois rangs de titre, sans capitales, au lieu de douze styles ; le nom
  d'une boucle se lit en entier dans sa fiche (#983).
- Barre d'onglets : des icônes tracées à la place des émojis (#943).
- Au bureau, les onglets sont en tête du panneau qu'ils commandent, et la
  carte descend jusqu'en bas de l'écran (#736).

#### Nouveautés — enablers

_Rien pour l'instant._

#### Bugs corrigés

- Après un rechargement, le réseau du Département d’un petit jeu ne disparaît
  plus de la carte (#847).
- Après un réseau muet, le bandeau « Hors connexion » s’efface quand la réponse
  finit par arriver (#1015).
- Zone annulée ou injoignable : la carte revient à la zone affichée (#774).
- Un objectif sur un itinéraire personnel n’est plus dit « bouclé » quand rien
  n’est parcouru (#1051).
- Sans stockage, une sortie finie avant l’ouverture de la base le dit ; et le
  bouton de repli, sans effet sur une sortie retrouvée en pause, n’est plus proposé (#1012).
- Stockage plein pendant une sortie : la poignée le dit depuis tous les
  onglets, et en gros texte l’avis ne pousse plus « Pause » et « Terminer » (#1013).
- Choisir une zone y mène la carte aussitôt, sans attendre Overpass (#774).
- Quand aucun itinéraire ne correspond, la liste dit quel critère élargir (#744).
- Un même nom de Département s’écrit partout avec la même apostrophe, ’ (#889).
- La légende de la carte dit « réseau du Département », sans « balisé » : ce
  mot était faux pour plusieurs Départements (#857).
- En gros texte au téléphone, « Emporter » est à l’écran à l’ouverture de la
  fiche : le jalon et l’effort passent sous les actions (#1040).
- Restaurer une sauvegarde répond à l’écran : la confirmation n’est plus sous
  les onglets, et un fichier illisible se dit sous les boutons (#1039).
- Au téléphone, l'itinéraire choisi se cadre sur la carte que la feuille,
  une fois repliée, laisse libre (revue de passage du 27/12).
- Au téléphone, le bouton ▶ de la carte dit « Démarrer » (#738).
- Au téléphone, « Voir un exemple » cadre une boucle à demi marchée, où l'on
  voit le parcouru et le restant, au lieu de 55 miettes (#914).
- Au téléphone, « + » et « − » zooment sur le milieu de ce qu'on voit de la
  carte, et non sous la feuille ; les recentrages visent le même point (#815).
- Au téléphone, le chargement d'une zone se voit : l'attente se pose au bas
  du panneau sans déplacer la liste, et la poignée le dit feuille repliée (#848).
- Les liens du crédit de la carte s'ouvrent dans un nouvel onglet : un doigt
  à côté d'un sentier quittait Sentiers, et arrêtait la sortie en cours (#864).
- « Abandonner » une sortie demande confirmation : un seul appui jetait
  des heures de marche (#999).
- Avec du réseau qui ne répond pas, l'application déjà visitée s'ouvre au
  bout de quatre secondes au lieu de rester blanche (#1006).
- De même, le profil d'une randonnée emportée s'affiche au lieu d'être attendu
  sans fin (#1015).
- Une mise à jour ratée sur réseau faible ne ferme plus l'application hors
  ligne : la version d'avant reste (#1001).
- Le conseil d'exporter une sortie que l'appareil n'a pas pu garder reste à
  l'écran quand on en démarre une autre (#1013).
- Un fichier déposé pendant l'ouverture de Sentiers ne s'affiche et ne compte
  plus deux fois (#1014).
- Stockage plein pendant l'enregistrement : l'écran le dit aussitôt, et ne
  promet plus de reproposer une sortie qui n'a pas pu être gardée (#1003).
- Toucher « Démarrer » dès l'ouverture n'efface plus la sortie interrompue :
  elle est rangée avec les autres, et l'application le dit (#1000).
- Le navigateur est prié de garder les données dès qu'on restaure une
  sauvegarde, enregistre une sortie, déclare un parcours ou importe un
  itinéraire, et plus seulement des traces (#1005).
- Une sortie retrouvée en pause après une fermeture s'affiche dès
  l'ouverture, au lieu d'attendre sous « Sorties » (#1002).
- Une sauvegarde qui échoue le dit, au lieu de laisser croire la copie
  faite (#1007).
- Un tronçon de GR se nomme par ses villes, « GR 70 · Luc – Langogne »,
  dans la fiche, les objectifs, les suggestions et les exports : ils
  s'appelaient tous « GR 70 ». Au téléphone, un titre long ne sort plus la
  croix de la carte résumé (#912).
- Pendant une sortie, « Pause » et « Reprendre » ont le dessin des autres
  boutons, et l'explication d'un chiffre vide tient sur deux lignes (#978).
- Le lien de la carte résumé annonce ce que la fiche permet : imprimer,
  emporter (#770).
- « Tracer sur la carte » grisé dit pourquoi, au doigt aussi (#763).
- Au survol, un lien garde son encre au lieu de prendre la couleur de la
  suppression (#980).
- Le guide de démarrage est un dialogue, pris au clavier (#884), sans liseré
  de focus parasite (#886).
- Commandes de carte : noms en français et liseré de focus de l'application
  (#893).
- Texte agrandi par le navigateur : onglets entiers, boutons de carte dans la
  page (#894), icônes effacées quand les onglets passent sur deux rangées
  (#897).
- Thème sombre : le texte et la croix des bulles de point d'intérêt se lisent
  (#896).
- Crédit de la carte déplié au doigt : le (i) ne recouvre plus le texte (#905).
- Overpass limité : un long délai se lit en heures, plus en centaines de
  minutes (#939).
- Enregistrement : un signal GPS perdu un instant ne met plus la sortie en
  pause ; seule la localisation refusée l'arrête, et l'alerte s'amène à
  l'écran (#913).
- Enregistrement : le retour du signal ou une pause n'effacent plus que
  l'alerte de signal perdu — « sortie non rangée » reste affichée (#954).
- Sections repliables : l'écart prévu entre les blocs s'applique de nouveau
  partout ; dans neuf sections sur dix, tout se collait sous le titre (#984).
- Recherche par numéro : « GR34 » trouve « GR 34 » (#933).
- Fiche au téléphone : un nom long ne l'élargit plus hors de l'écran (#931).
- Démonstration au téléphone : le cadrage se reprend quand le crédit se
  replie (#929).
- Légende : « parcouru » et « restant » montrent ce que la carte peint (#930).
- L'annonce de jalon nomme l'itinéraire ; le guide dit « numéro » (#932).
- Thème sombre : la balise du logo reste blanche (#934).
- Plus aucune commande au noir du navigateur (#940).

#### Nouveautés — technical enablers

- La CI ne tourne plus qu'une fois par PR, et joue les parcours en quatre
  parts simultanées ; `main` ne rejoue pas les parcours que la PR vient de
  passer (#1016).
- Le coût de chaque appel réel à Claude est conservé (#903).
- La relecture Claude des PR a son budget et son suivi (#904).
- Ce changelog (#908).
- Revue stratégique du 26/12, quatre personas de plus, audit design et
  proposition de direction artistique « Cartouche » avec sa planche (#938).
- Système visuel : un avis en cinq tons au socle (#975), dix familles de
  bouton et leur budget (#945, #950, #973), `DESIGN_SYSTEM.md` recompté et
  comparé au CSS à chaque `npm run listes` (#992).
- Hook de démarrage : une CI en cours n'est plus annoncée « en échec » (#927),
  et seules les poussées sur `main` sont lues (#972).
- Cap du 26/12 et audit design (#935).
