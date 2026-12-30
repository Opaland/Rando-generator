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

Chaque PR ajoute sa ligne, avec son numéro : une phrase courte, dans les mots
de quelqu'un qui randonne, commençant par le sujet (« Sortie : », « Carte : »)
dans les corrections. L'historique commence au
23/12 : ce qui précède se lit dans les PR fusionnées.

À chaque release : `X.0.0` pour une refonte ou une rupture (données locales
comprises), `x.Y.0` pour une nouveauté visible, `x.y.Z` pour des corrections.
La section « Depuis » prend alors le numéro et la date, et les trois points
montrés dans l'application sont réécrits (`src/core/version.ts`).

## Depuis la 1.13.2

### Applicatif

#### Nouveautés — features

- Chemins du Département sur la carte : la Drôme, et le Calvados avec sa zone (#87).

## 1.13.2 — 30/12

### Applicatif

#### Bugs corrigés

- Carte : sur une tablette debout ou un téléphone couché, le zoom se touche fiche ou tracé ouvert ; la légende le couvrait (#1158).
- Carte : sur ces mêmes écrans, « Démarrer une sortie » et « Ma position » ne débordent plus sur le panneau (#1158).
- Clavier : au téléphone, le focus ne passe plus sur les commandes de la carte cachées par la feuille ouverte en grand (#1159).
- Guide d’accueil : son texte défile au clavier (#1160).
- Lecteur d’écran : la fiche d’un itinéraire est un titre de deuxième niveau, sans niveau sauté (#1160).
- Texte agrandi : le guide ne déborde plus, la poignée de la feuille ne cache plus ce qu’on parcourt au clavier, et la fiche écrit le nom de l’itinéraire en entier (#1161).

## 1.13.1 — 30/12

### Applicatif

#### Bugs corrigés

- Installation : l’application déjà installée garde son identité, que la 1.10.0 avait changée (#1152).
- Mise à jour : hors ligne, demander quelque chose à Claude n’annonce plus une version qui n’existe pas, et le message parle du réseau (#1153).
- Mise à jour : une vérification qui échoue hors ligne recommence dès que le réseau revient (#1154).
- Trouver une sortie : « pas encore faite » écarte ce que vous avez bouclé ou coché à la main, au lieu de le proposer en premier (#1155).

## 1.13.0 — 30/12

### Applicatif

#### Nouveautés — features

- Import : les activités d’un autre sport laissées de côté dans un export Strava se revoient une à une, pour reprendre une randonnée mal étiquetée (#963).
- Sauvegarde : vos objectifs y sont, et reviennent quand vous la restaurez (#1150).

#### Bugs corrigés

- Ma position : quand le signal manque, elle dit qu’elle cherche encore et que le point est votre dernière position connue (#954).
- Sortie : le signal perdu se dit aussi sur la carte, plus seulement sous « Sorties » (#954).
- Itinéraire tracé : si l’appareil refuse de l’enregistrer, le tracé reste et on le dit (#1151).
- Import : l’avancement s’affiche pendant l’ouverture de nombreux fichiers `.gz`, et ne compte plus les activités écartées (#985, #963).

## 1.12.0 — 30/12

### Moteur

#### Bugs corrigés

- Au village : le kilomètre annoncé est celui des étapes, sans les trous du tracé (#1135).

### Applicatif

#### Nouveautés — features

- Emporter : les commerces et services des villages viennent avec la randonnée, et se lisent sans réseau avec leur date (#1135).
- Étapes : chacune dit dans quels villages se ravitailler, une fois les commerces cherchés ou emportés (#1135).

#### Bugs corrigés

- Itinéraire tracé : une fois enregistré, sa fiche et ses fichiers GPX disent encore qu’il passe par un tronçon marqué fermé, et avouent ne pas savoir hors de sa zone (#1128).
- Export GPX : celui d’un itinéraire balisé et celui de ses étapes portent aussi l’avertissement (#1128).

## 1.11.1 — 30/12

### Applicatif

#### Bugs corrigés

- Première visite : sur un réseau lent, la carte et la zone arrivent bien plus tôt, l’installation hors ligne passe après elles (#1111).
- Zone : l’attente d’une grosse zone dit quelle part est déjà reçue (#1111).
- Carte : cocher un réseau ne fige plus une grosse zone deux secondes, sauf s’il en est presque tout (#1111).
- Emporter : si le mode hors ligne s’installe encore, le bouton le dit et propose de réessayer (#1111).

## 1.11.0 — 30/12

### Moteur

#### Nouveautés — features

- Chemins du Département sur la carte : Saône-et-Loire, avec ses 197 circuits « Balades vertes », et sa zone (#87).

## 1.10.0 — 30/12

### Moteur

#### Nouveautés — features

- Chemins du Département sur la carte : Loir-et-Cher, sans ceux qu’il signale privés, disparus ou interrompus, avec sa zone (#1148).

#### Nouveautés — enablers

- Claude peut conclure par un outil, dont l’appel est sa réponse (#1092).

### Applicatif

#### Nouveautés — features

- Trouver une sortie : demandez à Claude, avec votre clé ; il cherche parmi les itinéraires publics de la zone et en propose jusqu’à trois (#1092).
- Mise à jour : le bandeau dit ce que la nouvelle version apporte (#1092).
- Installation : sur iPhone, la marche à suivre est écrite à l’écran (#1092).

#### Bugs corrigés

- Mise à jour : l’application installée cherche une nouvelle version quand on la reprend (#1092).

#### Nouveautés — technical enablers

- Personas : neuf fiches de plus et un tableau qui dit laquelle choisir (#1117).
- Deux skills : audit de la PWA et ajout d’un outil Claude ; le contrôle réel éprouve aussi le guide (#1092).

## 1.9.2 — 30/12

### Moteur

#### Bugs corrigés

- Étapes : elles se comptent en vrais kilomètres et leurs coupures se calent sur le bon refuge ; le GR 5 des Vosges annonçait 300 km pour 234 (#838).

## 1.9.1 — 30/12

### Moteur

#### Bugs corrigés

- Import : le trajet fait pendant une pause n'est plus compté dans un TCX ou un FIT, ni relié dans un itinéraire importé (#1130).
- Import : une sortie GPX porte la date de la marche, pas celle de l'export du fichier, et plus jamais 1970 (#1131).
- Import : un GPX en UTF-16 se lit, et les noms d'un ZIP fait sous Windows gardent leurs accents (#1132).

### Applicatif

#### Bugs corrigés

- Import : l'export de compte Garmin se dépose tel quel, avec les archives qu'il contient ; ses fichiers sans position tiennent en une phrase (#1129).
- Import : une archive protégée par un mot de passe le dit, avec quoi faire (#1132).
- Sortie : terminée sans position reçue, elle dit que rien n'a été enregistré ; une seule position ne range plus une sortie de 0 km (#1133).
- Import : toucher deux fois un doublon ne l'ajoute plus deux fois (#1134).
- Sauvegarde : faite pendant le démarrage, elle attend toutes vos sorties ; restaurée incomplète, elle le dit (#1134).
- Carte : au téléphone, le crédit ne se pose plus sur « Ma position » ni sur « Démarrer » d'un onglet à l'autre (#1138).
- Clavier : le focus suit le geste au lieu de repartir du haut de la page — sortie, déclaration, suppression, recherche d'eau, tracé, choix d'un itinéraire, panneau replié (#1139).
- Fiche : le nom des points d'intérêt se lit en entier (#1140).
- Lecteur d'écran : l'attente d'une zone et sa fin se disent aussi feuille repliée ou sur un autre onglet (#989).
- Lecteur d'écran : le plan des titres ne saute plus de niveau au bilan de saison (#1141).
- Zones : la liste grandit avec le gros texte (#865).

## 1.9.0 — 30/12

### Applicatif

#### Nouveautés — features

- Tracé : dessiner un itinéraire qui emprunte un tronçon marqué fermé dans OpenStreetMap vous prévient (#1121).
- Objectifs : « Emporter ce qu'il reste » prévient d'un tronçon marqué fermé, à l'écran et dans le GPX (#1121).

#### Bugs corrigés

- Grosse zone : la carte ne se fige plus quand la progression arrive, quand on ouvre une fiche ou à chaque point GPS d'une sortie (#1125).
- Grosse zone : elle s'ouvre et se rouvre nettement plus vite, et changer la tolérance bloque beaucoup moins l'écran (#1126).
- Liste : taper dans le filtre ou choisir un itinéraire ne redessine plus toutes les lignes (#1127).

## 1.8.0 — 30/12

### Moteur

#### Nouveautés — features

- Itinéraire : la nuit, Claude présente les GR et GR de Pays des zones
  publiées, à partir de ce qu'OpenStreetMap en dit (#795).

### Applicatif

#### Nouveautés — features

- Fiche : « Au village » cherche, à votre demande, les commerces, les lits, les tables, la mairie et le dépannage à moins d'un kilomètre du tracé, village par village (#285).
- Guide de démarrage : « À propos » le rouvre à tout moment ; il nomme les onglets et l'endroit où ajouter ses sorties (#767).
- « À propos » et la page « Pourquoi » se lient dans les deux sens (#767).

## 1.7.0 — 29/12

### Applicatif

#### Nouveautés — features

- Tableau de bord : il se lit sur une période — cette année, l'année passée ou deux dates (#803).
- Fiche : la largeur du chemin au plus étroit, quand OpenStreetMap la connaît (#1115).
- Import : un GPX, FIT ou TCX qui déclare un autre sport attend votre avis (#910).

#### Bugs corrigés

- Pages d'aide : la définition des réseaux et ce que reçoit chaque service sont dits pareil partout (#766).

#### Nouveautés — technical enablers

- Contrôle « ce qui sort » : « À propos » et la page « Pourquoi » ne peuvent plus diverger (#766).

## 1.6.0 — 29/12

### Moteur

#### Nouveautés — enablers

- Fermetures : les chemins qu'OpenStreetMap marque fermés à pied sont lus et gardés avec leur date, dans les zones comme dans leurs extraits (#1101).

### Applicatif

#### Nouveautés — features

- Fiche : les tronçons marqués fermés dans OpenStreetMap sont annoncés, avec le motif, la longueur et la date ; elle dit aussi que beaucoup de fermetures y manquent (#1102).
- Carte : un tronçon marqué fermé est barré, et la légende le nomme (#1103).
- Prochaine sortie et objectifs : une proposition qui passe par un tronçon marqué fermé le dit (#1104).

## 1.5.1 — 29/12

### Moteur

#### Bugs corrigés

- Objectifs : un sentier que la carte découpe en morceaux se compte d'un trait, au lieu d'être annoncé par bouts de cent mètres (#1038).

### Applicatif

#### Bugs corrigés

- Exemple : le quitter ne fait plus disparaître une sortie importée pendant qu'il se préparait (#887).
- Sauvegarde : restaurer deux fichiers d'affilée garde les sorties des deux, et réécrit celles que l'appareil plein avait refusées (#963).
- Données : si une partie ne se lit pas, le reste s'affiche et Sentiers dit qu'il en manque (#989).
- Itinéraires : un import garde ce qu'il a lu quand la place manque, et dit que rien n'est enregistré (#989).
- Hors connexion : sur un réseau lent, « Pourquoi Sentiers » s'ouvre au lieu de l'application (#1015).
- Strava : les sorties en fauteuil sont proposées à l'import (#868).
- Zone : toucher deux fois une zone la charge, au lieu d'annuler aussitôt, et « Annuler » se voit sur un petit téléphone (#989).
- Carte : sur un petit téléphone, « Ma position » n'est plus cachée par le crédit (#1038).
- Fiche : elle ne dépasse plus derrière le panneau ouvert (#1038).
- Téléphone couché : les commandes restent sur la carte et « Voir la fiche » se touche (#1038).
- Clavier : le focus ne se perd plus en ouvrant l'exemple ni en le quittant (#887).

## 1.5.0 — 29/12

### Moteur

#### Nouveautés — features

- Zones : la Corse, la Guadeloupe, la Martinique, la Guyane, La Réunion et Mayotte se choisissent dans la liste (#1116).

#### Nouveautés — enablers

- Fermetures de GR : ce qu'OpenStreetMap en sait est mesuré, et les étiquettes à lire sont choisies (#1100).

### Applicatif

#### Nouveautés — features

- Zone : quelques phrases la présentent, écrites la nuit par Claude à partir de données publiques (#797).
- Fiche : avec « Ma position », vos coordonnées se copient pour signaler un problème de balisage (#800).
- Carte et liste : les sigles et les signes s'expliquent d'un toucher, plus seulement au survol (#763).

#### Bugs corrigés

- Crédits : les réseaux des Départements disent de quand date leur jeu, quand le Département le dit (#1057).

## 1.4.0 — 29/12

### Applicatif

#### Nouveautés — features

- Trouver une sortie : une section dépliée dans « Progression », qui réunit les propositions de « Prochaine sortie » et les filtres, juste au-dessus de la liste (#760).
- À propos : un sommaire en tête, et des liens « ? » qui mènent à la bonne section depuis les cases de réseau, Sauvegarde et Claude (#768).
- Avis : un signe et un premier mot en gras disent s’il s’agit d’une erreur, d’une attente ou d’une réussite, sans compter sur la couleur (#1098).
- Hors connexion : une ligne au lieu de sept au téléphone, le détail au toucher (#1098).
- Écrans un peu plus aérés : sept espacements et trois arrondis au lieu de huit et quatre (#1099).

## 1.3.1 — 29/12

### Applicatif

#### Bugs corrigés

- Zone : sur un réseau lent, une grosse zone finit de s’ouvrir au lieu d’être abandonnée à 45 secondes, et l’attente dit combien est déjà reçu (#1111).
- Contraste élevé : la légende garde ses couleurs, l’onglet où l’on est se reconnaît et une barre pleine diffère d’une barre vide (#1108).
- Zoom à 300 ou 400 % : toucher un onglet montre son contenu, l’en-tête défile pour lui laisser la place (#1109).
- Commande vocale : « GRP » et le texte de la poignée du panneau répondent quand on les dit (#1110).

## 1.3.0 — 29/12

### Applicatif

#### Nouveautés — features

- Réseaux : chacun se reconnaît à sa balise dessinée, avec son nom à côté ; quand OpenStreetMap décrit celle du terrain, c’est elle qu’on voit (#1095).
- Progression : la barre est une échelle, graduée à 25, 50 et 75 % (#1094).
- Textes : cinq tailles au lieu de treize, rien sous 14 px, et la même police pour les titres et le texte (#1097).

#### Bugs corrigés

- Clavier : le trait qui montre où l’on est ne se confond plus avec le tracé d’un GR (#1096).
- Textes secondaires et avis d’erreur : plus contrastés, et l’erreur n’a plus le rouge du GR (#1096).

## 1.2.1 — 29/12

### Applicatif

#### Bugs corrigés

- Sortie : si celle d’avant ne peut pas être relue, Sentiers le dit au lieu de l’effacer sans un mot (#1012).
- Sortie : l’avis « pas enregistrée » disparaît quand elle a fini par l’être (#1012).
- Carte : sur une tablette en gros texte, « + » et « − » visent de nouveau ce qu’on voit quand une fiche est ouverte (#1038).
- Liste des itinéraires : le champ de filtre dit « numéro » et non plus « ref » (#1038).
- Zone : autour d’une ville de Nouvelle-Calédonie où rien n’est balisé, Sentiers propose la zone du territoire (#745).
- Onglets : « Progression » garde son nom en gros texte et sur un petit écran (#746).
- Import : un gros export compressé deux fois (« .zip.gz ») s’ouvre, au lieu d’être refusé (#1065).
- Carte : au téléphone, les boutons de droite ne cachent plus le bord de ce qu’on cadre (#1077).
- Hors ligne : une mise à jour incomplète n’abîme plus la version déjà installée (#1012).

## 1.2.0 — 29/12

### Applicatif

#### Nouveautés — features

- Carte : les réseaux masqués sont annoncés, « 3 GR masqués — afficher », et rendus d'un toucher (#759).
- Fiche : le plus long morceau parcouru d'un seul tenant, et combien de trous il reste (#807).
- Tracer un itinéraire : aussi au clavier, les flèches déplacent la carte et Entrée pose une étape (#758).

#### Bugs corrigés

- Textes : un seul mot, « sortie ». « Mes traces » devient « Mes sorties », le graphique par mois s'appelle « Historique », et l'aide de la proximité cite le bon bouton, « Ma position » (#765).
- Réglages : deux sections nommées, « Comptage » et « Claude » ; les renvois vers la clé y mènent, en mode simple aussi (#762).
- Confidentialité : la promesse de tête nomme son exception, la forme d’un itinéraire importé ou tracé (#840).
- Tableau de bord : le palmarès et le nombre de « bouclés » ne retiennent que les itinéraires qui ont un nom ou un numéro (#911).

## 1.1.0 — 29/12

### Moteur

#### Nouveautés — features

- Chemins du Département sur la carte : Pas-de-Calais, sans ceux qu’il signale anciens, refusés, supprimés ou à créer (#960).
- Réseau PDIPR des Pyrénées-Atlantiques en fond, avec sa zone (#1091).

#### Bugs corrigés

- « Réseau du Département » : une portion partagée par deux itinéraires se compte une fois (#1056).
- Les pourcentages et les kilomètres parcourus pèsent chaque chemin à sa longueur : ils bougent tous une fois, surtout sur les boucles de moins de 5 km, et un itinéraire peut gagner ou perdre son « bouclé » (#971).

### Applicatif

#### Nouveautés — features

- Tableau de bord : un message prévient, une fois, que les pourcentages ont changé de calcul (#1089).

#### Bugs corrigés

- Carte : ce qui reste à marcher ressort mieux, et la légende dit que le réseau du Département est compté à part (#675, #701).
- Carte : au téléphone, ce qu'on ouvre se cadre sous la légende, et non derrière (#1033).
- Sauvegarde : déposée parmi ses sorties, elle est restaurée au lieu d’être refusée (#1004).
- Hors ligne : un « Emporter » incomplet se relance et ne redemande que ce qui manque ; un appareil plein est annoncé (#1008).
- Exemple : au téléphone, le bandeau « Démonstration » ne cache plus le chiffre principal (#1025).
- Mes sorties : à un seul mois, plus de barre pleine largeur qui ne compare rien (#1022).
- Carte : « Ma position » et « Guide de démarrage » ont le même dessin (#729).
- Couleurs : le rouge ne désigne plus que le balisage et les dangers ; le témoin d’enregistrement se lit en thème sombre (#732).

#### Nouveautés — technical enablers

- Les notes de version sont lisibles : classées par type, le moteur à part (#1066).
- Outillage de construction mis à jour : Vite 8.4.6 (#1068).
- Les mises à jour de dépendances aux contrôles verts se fusionnent seules (#663).
- Dépendances de développement mises à jour contre des alertes de sécurité, dont ESLint 10.17.

## 1.0.0 — 28/12

### Moteur

#### Nouveautés — features

- Chemins du Département sur la carte : Côtes-d'Armor (#888), Finistère (#902), Loire-Atlantique (#1055).
- Chemins du Département aussi en Maine-et-Loire, Indre-et-Loire, Hérault et Charente (#1063).
- Les kilomètres déjà parcourus sur ces chemins sont comptés à part (#917).

#### Nouveautés — enablers

- Le GR 20 et trois parties du GR 70 sont découpés en étapes par un texte écrit la nuit (#901).

#### Bugs corrigés

- Les archives compressées s’ouvrent, jusqu’à 64 Mo une fois décompressées (#985).
- Un fichier `.gpx.gz`, `.fit.gz` ou `.tcx.gz` seul est lu (#976).
- Export Strava : deux sorties de même nom ne se confondent plus, et les noms en cyrillique ou en japonais sont gardés (#948).
- Export Strava : les parcours prévus mais jamais faits ne comptent plus (#910).
- Le total des kilomètres est juste : il était gonflé, jusqu’à 26 % sur certains sentiers ; les pourcentages ne changent pas (#966).
- Les GR découpés en morceaux, comme le GR 34, le GR 70 ou le GR 5, arrivent entiers (#912).
- Les petits sentiers sans nom sont regroupés par réseau : l’Isère passe de 5 346 « itinéraires » à 434 (#911).
- Les lieux où dormir sont cherchés à part des autres points d’intérêt (#906).

#### Nouveautés — technical enablers

- Le tag et la release GitHub sont créés automatiquement (#1064).
- Un contrôle vérifie que les trois écrans donnent la même longueur (#742).

### Applicatif

#### Nouveautés — features

- Objectifs : l’application dit où partir pour avancer le plus sur un itinéraire choisi (#802).
- Ce qu’il reste à parcourir s’emporte en GPX (#928).
- Les zones de la liste s’ouvrent sans attendre les serveurs de cartes (#915).
- Après un import, l’application dit ce qui a avancé (#769).
- « Je l’ai déjà fait » se voit dans la liste, et ces kilomètres ne sont plus à parcourir (#994).
- Un balisage effacé ou un danger se signale via Suricate (#800).
- L’accueil dit à quoi sert l’application et mène droit à l’import (#914).
- « Je viens de Strava » explique pas à pas comment récupérer ses sorties (#914).
- Sans sortie importée, le bouton propose « Ajouter mes sorties » (#914).
- Un GR en plusieurs tronçons tient sur une ligne, avec son avancement (#912).
- L’écran reste allumé pendant une sortie, quand le navigateur le permet (#913).
- Le tableau de bord met en avant la distance totale parcourue (#918).
- Le tableau de bord compte les chemins du Département, visibles sur la carte (#917).
- Export Strava : vélo, natation et ski ne sont plus importés, et c’est dit (#910).
- Export Strava : les sorties gardent leur nom Strava (#910).
- La fiche du GR 20 décrit ses étapes (#947).
- « Emporter hors ligne » est l’action principale d’une fiche (#735).
- Chaque pourcentage dit sur quoi il porte (#892).
- La zone affichée et le nombre d’itinéraires sont lus par les lecteurs d’écran (#885).
- Des couleurs plus lisibles, le rouge réservé aux GR (#952, #965).
- Des titres plus simples et des noms de boucle affichés en entier (#983).
- Des icônes à la place des émojis dans la barre d’onglets (#943).
- Sur ordinateur, les onglets sont au-dessus du panneau et la carte prend toute la hauteur (#736).

#### Bugs corrigés

- Sortie : toucher « Démarrer » dès l’ouverture n’efface plus la sortie interrompue (#1000).
- Sortie : une sortie en pause réapparaît dès l’ouverture (#1002).
- Sortie : « Abandonner » demande confirmation (#999).
- Sortie : un signal GPS perdu un instant ne met plus en pause (#913).
- Sortie : l’alerte « sortie non enregistrée » reste affichée (#954).
- Sortie : sans stockage disponible, l’application le dit, et un bouton sans effet disparaît (#1012).
- Sortie : un téléphone plein est signalé aussitôt (#1003, #1013).
- Sortie : le conseil d’exporter une sortie non gardée reste à l’écran (#1013).
- Sortie : « Pause » et « Reprendre » ressemblent aux autres boutons (#978).
- Sauvegarde : restaurer répond à l’écran, même en cas d’échec (#1039).
- Sauvegarde : un échec est signalé (#1007).
- Données : le navigateur est prié de les conserver dès qu’il y a quelque chose à garder (#1005).
- Import : un fichier déposé à l’ouverture ne compte plus deux fois (#1014).
- Hors ligne : sur un réseau muet, l’application s’ouvre au bout de quatre secondes (#1006).
- Hors ligne : le profil d’une randonnée emportée s’affiche (#1015).
- Hors ligne : une mise à jour ratée n’empêche plus d’ouvrir l’application (#1001).
- Hors ligne : le bandeau disparaît quand le réseau finit par répondre (#1015).
- Carte : les chemins du Département ne disparaissent plus au rechargement (#847).
- Carte : choisir une zone y mène aussitôt ; si on annule, la carte revient (#774).
- Carte : la légende correspond à ce qui est dessiné (#857, #930).
- Carte : « + », « − » et le recentrage visent la partie visible au téléphone (#815).
- Carte : le chargement d’une zone se voit au téléphone (#848).
- Carte : l’itinéraire choisi est bien cadré au téléphone (#1036).
- Carte : « Voir un exemple » montre du parcouru et du restant (#914).
- Carte : le bouton de départ dit « Démarrer » (#738).
- Carte : les liens du crédit s’ouvrent à part et n’arrêtent plus la sortie (#864).
- Carte : le crédit déplié ne cache plus son texte, et le cadrage se reprend quand il se replie (#905, #929).
- Carte : les boutons sont nommés en français (#893).
- Recherche : « GR34 » trouve « GR 34 » (#933).
- Recherche : sans résultat, la liste dit quel critère élargir (#744).
- Fiche, objectifs et exports : un tronçon de GR porte le nom de ses villes, et la croix du résumé reste à l’écran (#912).
- Fiche : un nom long ne déborde plus au téléphone (#931).
- Fiche : « Emporter » est visible à l’ouverture, même en gros texte (#1040).
- Fiche : le lien du résumé annonce ce qu’on peut faire (#770).
- Un objectif sur un itinéraire personnel jamais parcouru n’est plus annoncé « bouclé » (#1051).
- « Tracer sur la carte » grisé dit pourquoi (#763).
- Texte agrandi : onglets et boutons restent à l’écran (#894, #897).
- Thème sombre : bulles et logo se lisent (#896, #934).
- Clavier : le guide de démarrage se prend au clavier (#884, #886).
- Présentation : liens, sections repliables et commandes harmonisés (#980, #984, #940).
- Une longue attente des serveurs de cartes se lit en heures (#939).
- Les annonces nomment l’itinéraire concerné (#932).
- Les apostrophes des noms de Départements sont les mêmes partout (#889).

#### Nouveautés — technical enablers

- Contrôles automatiques plus rapides (#1016) et démarrage de session corrigé (#927, #972).
- Coût, budget et suivi des relectures par Claude (#903, #904).
- Ce changelog (#908).
- Revue stratégique et audit du design (#935, #938).
- Système visuel : avis et boutons unifiés et documentés (#945, #950, #973, #975, #992).
