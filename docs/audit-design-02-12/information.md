# Audit 02/12 — Architecture de l'information (lecture du code et des textes)

Regard : où vit chaque information, où vit l'aide, combien de gestes pour l'atteindre.
Aucun navigateur lancé : les nombres de gestes sont **déduits du code** (états initiaux,
règles de `core/maquetteOnglets.ts`), pas mesurés à l'écran. Ce qui est jugement est dit tel.

## 1. Arbre de l'application

Disposition par défaut : onglets (`core/maquetteOnglets.ts:191-199`, `?maquette=accordeons` rend l'ancienne).
Point de rupture 800 px (`App.module.css:272-274`).
- **Compact (≤ 800 px)** : la barre d'onglets *filtre* les sections (`App.tsx:205,212-213`) ; le panneau est
  une feuille à trois positions repliée/moitié/pleine (`App.tsx:78-88,477-494`), poignée titrée
  « Zones, traces et réglages » tant qu'aucun % n'existe (`core/poignee.ts:33`).
- **Large (> 800 px)** : barre présente mais *ne filtre pas* — un onglet fait défiler jusqu'à sa première
  section (`App.tsx:313-319`, `maquetteOnglets.ts:131-165`) ; colonne repliable par « ‹ » (`App.tsx:459-471`).
- **Mode simple** (`core/affichage.ts:135-149`) : cache itinéraires (liste + Mes itinéraires), objectifs,
  prochaine sortie, historique, réglages, sauvegarde. « Affichage » reste partout (`App.tsx:553-562`).

```
Sentiers
├─ En-tête (App.tsx:385-429)
│   ├─ « Sentiers »
│   ├─ phrase de confidentialité ............ large seulement (App.module.css:294)
│   ├─ lien « Pourquoi Sentiers » → pourquoi.html ... large seulement (App.module.css:283)
│   └─ bouton « À propos » → dialogue About ......... toutes largeurs
├─ Bandeaux : hors ligne (OfflineBanner.tsx:95), mise à jour (UpdateBanner.tsx:52), alerte base (App.tsx:434),
│   démonstration (DemoBanner.tsx:26, dans le panneau)
├─ Carte (MapView, main)
│   ├─ légende (MapLegend.tsx:50) — réseaux (infobulle title=, l.60), terrain, « réseau balisé du Département », parcouru/restant
│   ├─ « Ma position » / « Suivi actif » (LocateButton.tsx:55)
│   ├─ « ▶ Démarrer une sortie » (DemarrerRapide.tsx:31) — onglets seulement, hors onglet Sorties (App.tsx:653-668)
│   ├─ Guide de démarrage (EmptyState) en surcouche / rappel « Guide de démarrage » (App.tsx:637-649)
│   ├─ Carte résumé d'un itinéraire (ItineraryCard) ← clic dans une liste
│   │    └─ « ☆ Suivre comme objectif », « Voir le détail (altimétrie, points d'intérêt) → » (ItineraryCard.tsx:80-95)
│   ├─ Fiche détail (ItineraryDetail) ← clic sur un tracé de la carte, ou depuis la carte résumé
│   │    ├─ balisage peint, « Incliner la carte », %, effort
│   │    ├─ Exporter en GPX · Suivre comme objectif · Imprimer cette fiche · Emporter (hors ligne) · « Je l'ai déjà fait »
│   │    │    (ItineraryDetail.tsx:388-441)
│   │    ├─ Infos pratiques (l.452) · Sous les pieds (l.527) · Qualité de la donnée (l.570) · Étapes (l.629)
│   │    └─ Profil altimétrique (l.710) · Points d'intérêt (PoiSection, l.772)
│   └─ Panneau de tracé « Tracer un itinéraire » (RouteDrawer.tsx:39) → enregistre dans « Mes itinéraires » (l.149)
├─ Panneau (aside, App.tsx:441-594), ordre de rendu = ordre en large
│   ├─ [Carte]       Zone (ZonePicker) : commune · zones groupées · Grands itinéraires · « Ou par numéro d'itinéraire »
│   ├─ [Sorties]     Enregistrer une sortie (Enregistreur.tsx:68)
│   │                Mes traces (TrackManager.tsx:134) — dépôt GPX/FIT/TCX/ZIP, doublons, liste par année,
│   │                     par trace : étoiles, « Raconter cette sortie » (Claude), déclarations (l.410)
│   │                Mes itinéraires (CustomItineraries.tsx:72) — import GPX/GeoJSON (PDIPR), « Tracer sur la carte »
│   │                Mes sorties (History.tsx:66) — totaux, graphique, Bilan de saison (Claude), Questions (Claude)
│   ├─ [Progression] Tableau de bord (Dashboard.tsx:136) — %, réseaux, top 5, « Enregistrer mon bilan en image »
│   │                Mes objectifs (Objectifs.tsx:44)
│   │                Prochaine sortie (NextOuting.tsx:56)
│   │                Itinéraires (n) (ItineraryList.tsx:362) — texte, cases de réseau (pilotent AUSSI la carte),
│   │                     tri, ▸ « Trouver une sortie » replié (DiscoveryFiltersPanel.tsx:92-95) :
│   │                     phrase libre, longueur, durée, D+, forme, sol, proximité, eau
│   ├─ (tous onglets) Affichage : gros texte, simple/complet (ModeSwitch.tsx:24)
│   ├─ [Réglages]    Précision de suivi GPS (Settings.tsx:74) — tolérance, seuil « bouclé », Claude (facultatif)
│   │                Sauvegarde (Backup.tsx:49)
│   ├─ (tous onglets) Installer Sentiers (InstallButton.tsx:100)
│   └─ (tous onglets) pied : « Pourquoi Sentiers ? » (compact seulement) + crédits (App.tsx:574-592)
├─ Barre d'onglets Carte · Sorties · Progression · Réglages (maquetteOnglets.ts:56-78, BarreOnglets.tsx)
└─ Dialogue « À propos de Sentiers » (About.tsx:42)
     Vos traces restent chez vous · Ce qui sort de votre appareil (CeQuiSort) · Ce qui est sorti d'ici (SortiesReseau,
     compteur mesuré) · Données et licences (+ réseaux départementaux) · GR/GRP/PR · Marques · Prudence ·
     Comment est calculée la progression
```

### Gestes depuis l'accueil (déduits du code, à confirmer par les regards « écran »)

| Destination | Compact, 1er lancement | Compact, zone restaurée | Large |
|---|---|---|---|
| Choisir une zone | poignée (feuille repliée sous le guide, `maquetteOnglets.ts:279`) + 1 = **2** (+1 si le guide doit être fermé d'abord — à mesurer) | onglet Carte + section repliée (`ZonePicker.tsx:94`) + 1 = **3** | **1** |
| Déposer une trace | onglet Sorties (moitié, `:250`) + « Choisissez vos fichiers » = **2** | **2** | 1 (défilement) |
| Démarrer un enregistrement | **1** (▶ sur la carte) | **1** | 1 (▶) ou Démarrer |
| Voir son % global | lu sur la poignée (0 geste) | 0 | Tableau de bord (défilement) |
| Trouver une sortie (filtres) | onglet Progression + défiler sous 3 sections + déplier = **3 + défilement** | idem | défilement + 1 |
| Fiche détail d'un itinéraire | via la liste : Progression + clic + « Voir le détail » = **3** ; via la carte : **1** clic sur le tracé | idem | 2 (liste) / 1 (carte) |
| Imprimer | fiche détail + « Imprimer cette fiche » = **2 à 4** | idem | idem |
| Réglage de tolérance | onglet Réglages + défiler sous « Affichage » + section (repliée si aucune donnée, `Settings.tsx:63`) | idem | défilement |
| À propos | **1** (en-tête) | 1 | 1 |
| Pourquoi Sentiers | poignée + défiler jusqu'au pied = **2 + défilement** | idem | **1** (en-tête) |

## 2. Inventaire de l'aide

| Aide | Où elle vit | Ce qu'elle explique | Depuis où on y arrive | Là où l'on bloque ? |
|---|---|---|---|---|
| Guide de démarrage | surcouche sur la carte, `EmptyState.tsx:13-90` | 3 étapes (zone, traces/enregistrer, lire), « Voir un exemple », confidentialité | automatique tant qu'**aucune donnée** (`core/affichage.ts:76-83`) ; rappel « Guide de démarrage » idem (`App.tsx:638-649`, `affichage.ts:99-104`) | Oui au 1er lancement. **Introuvable dès la première donnée** : ni Réglages ni À propos ne le rouvrent (grep `guide` sur `About.tsx`, `Settings.tsx`, `ModeSwitch.tsx` : rien). Étape 1 dit « dans le panneau » (`EmptyState.tsx:47`) — mot absent de l'écran compact, où la poignée dit « Zones, traces et réglages » (`core/poignee.ts:33`) |
| Bandeau de démonstration | panneau, `DemoBanner.tsx:26-44` + `FinDeDemonstration.tsx` | que les chiffres sont fictifs, comment sortir | automatique en démo | oui |
| « À propos de Sentiers » | dialogue, `About.tsx:42-203` | confidentialité, ce qui sort (CeQuiSort), compteur mesuré (SortiesReseau), licences et réseaux départementaux, GR/GRP/PR, marques, prudence, calcul de la progression | bouton d'en-tête, toutes largeurs (`App.tsx:419-428`) ; cité en texte par `EmptyState.tsx:73`, `CustomItineraries.tsx:80` | Non : c'est un fourre-tout **après coup**. Il porte seul l'explication des GR/GRP/PR (en dehors d'une infobulle), du calcul et du fond départemental gris (`MapLegend.tsx:105-111` le reconnaît lui-même) |
| `public/pourquoi.html` | page statique hors application | le problème, les concurrents, ce qu'on ne fera pas, ce qui sort, ce que ça coûte, « Concrètement » | en-tête **large seulement** (`App.tsx:412-418`, masqué `App.module.css:283`) ; pied du panneau en compact (`App.tsx:575-581`) ; aucun lien depuis À propos, et la page ne renvoie pas à À propos (grep `href` : seulement `./`, `pourquoi.html:207,453`) | page de présentation, pas une aide d'usage |
| Aides en ligne (paragraphes) | `Enregistreur.tsx:94-101` (écran allumé), `TrackManager.tsx:178-180` (archive Strava/Garmin), `CustomItineraries.tsx:76-86` (GeoJSON/PDIPR), `NextOuting.tsx:59-60` (règle), `Settings.tsx:115-118,159-164` (tolérance, bouclé), `Backup.tsx:54-77,132-140`, `BoutonEmporter.tsx:145-153`, `DeclarerParcouru.tsx:47,79`, `RouteDrawer.tsx:52-53,149-150`, `DiscoveryFiltersPanel.tsx:359-375` (eau, position), `Dashboard.tsx:185-203` (déclaré, hors zone), fiche `ItineraryDetail.tsx:538-562,582,620,632-645` | sur place | oui — c'est la meilleure part de l'aide : collée au geste |
| Infobulles `title=` | `MapLegend.tsx:60` (définition de chaque réseau), `ItineraryList.tsx:520,533-536,561,575,594` (⚠ tracé incomplet, durée estimée, détour, effort, bouclé), `CustomItineraries.tsx:102-106` (**pourquoi « Tracer sur la carte » est grisé**), `RouteDrawer.tsx:88,98`, `LocateButton.tsx:46-49` | survol souris | **Inatteignables au doigt.** En compact — la disposition de Sylvie, Jeanine, Théo — la seule définition en place de « GR/GRP/PR » et la raison d'un bouton désactivé n'existent pas |
| Messages d'erreur | zone `ZonePicker.tsx:173-195` (+ textes `core/overpass.ts`, `store/trancheZone.ts:339`), traces `TrackManager.tsx:227`, enregistrement `Enregistreur.tsx:75`, tracé `RouteDrawer.tsx:63`, sauvegarde `Backup.tsx:148`, base `App.tsx:434-438`, Claude `lib/claude.ts:166-169` | à l'endroit du geste ; `useDefilerVersAlerte` amène l'alerte zone sous les yeux (`ZonePicker.tsx:48-50`) | oui ; ils nomment presque tous un remède (« Actualiser les tracés », « choisissez une zone dans la liste ») |
| Renvois vers Claude sans clé | `BilanDeSaison.tsx:36`, `RecitDeSortie.tsx:34` : « collez votre clé… dans Réglages » | texte | l'onglet Réglages n'a **aucun titre « Claude »** : le bloc vit dans la section « Précision de suivi GPS » (`Settings.tsx:74,167`), repliée sans données (`Settings.tsx:63`) |
| Étoiles d'une sortie | `TrackManager.tsx:530-548` | rien : ★★☆ sans légende ; les seuils 40/75 % (`core/affichage.ts:168`) ne sont écrits nulle part à l'écran | — | non |

## 3. Constats

### I1 — Les GR sont masqués sur la carte, et la seule commande qui les rend est dans l'onglet Progression
- **Observation.** `GR` et `INTERNATIONAL` sont repliés par défaut (`core/lisibilite.ts:56-59`) dès qu'une zone en compte plus de deux (`lisibilite.ts:68,108-112`), appliqué à chaque zone (`App.tsx:183-186`). La légende ne nomme que ce qui est dessiné (`core/legende.ts:82`) : rien sur la carte ne dit qu'un réseau est caché. Les cases qui rendent un réseau et la phrase « N GR sont masqués… Tout afficher » vivent dans la liste « Itinéraires », onglet **Progression** (`ItineraryList.tsx:380-395,424-436`, `maquetteOnglets.ts:116-121`). Au téléphone, depuis l'onglet Carte, aucun chemin visible.
- **Personas.** Camille (GTA), Bernard (veut ses GR du Pilat), Sylvie (ne sait pas que « GR » existe, donc ne cherche pas la case).
- **Coût.** On conclut « il n'y a pas de GR ici » — le mensonge par omission que #322 voulait éviter, déplacé de la liste à la carte.
- **Issue proposée :** « Carte : dire qu'un réseau est masqué, et le rendre depuis la carte (légende ou onglet Carte) ». **P1, M.**

### I2 — L'onglet Réglages n'a aucun titre « Claude », alors que trois écrans y envoient
- **Observation.** `BilanDeSaison.tsx:36`, `RecitDeSortie.tsx:34` et `CeQuiSort.tsx:68` disent « votre clé… dans Réglages ». **En mode simple, le renvoi mène nulle part** : « Raconter cette sortie » reste sous Mes traces (visible en simple, `core/affichage.ts:140`) alors que Réglages est caché (`affichage.ts:146`). Le bloc Claude est rendu **à l'intérieur** de la section titrée « Précision de suivi GPS » (`Settings.tsx:74,167`), avec la tolérance et le seuil « bouclé » ; cette section est repliée tant qu'il n'y a pas de données (`Settings.tsx:63`). En compact, l'onglet Réglages s'ouvre sur « Affichage » (`App.tsx:553-562`). La même section mélange trois réglages sans rapport sous un titre qui n'en décrit aucun bien : ce n'est pas une précision GPS, c'est la règle de comptage (légende « Quand compter un sentier comme parcouru », `Settings.tsx:79`).
- **Personas.** Karim (veut le récit de sa sortie), Nadia ; pour la tolérance, Sylvie (« tolérance de matching » déjà relevé dans `PERSONAS.md` § Sylvie).
- **Coût.** Une fonction annoncée qu'on ne trouve qu'en ouvrant une section au nom trompeur.
- **Issue proposée :** « Réglages : séparer “Comptage” (tolérance, bouclé) et “Claude” en sections nommées ». **P2, S.**

### I3 — Les infobulles portent des explications que le doigt n'atteint jamais
- **Observation.** `title=` est le seul porteur de : la définition de GR/GRP/PR/… sur la carte (`MapLegend.tsx:60`, source `lib/networkDisplay.ts:172-186`) ; la raison pour laquelle « Tracer sur la carte » est grisé (`CustomItineraries.tsx:102-106`) ; ⚠ tracé incomplet, durée estimée, détour, effort, bouclé dans la liste (`ItineraryList.tsx:520,533-536,561,575,594`). Aucun équivalent visible au toucher.
- **Personas.** Sylvie (téléphone seul), Jeanine, Théo (« un mot de vocabulaire de randonneur employé sans être expliqué », `PERSONAS.md` § Théo).
- **Coût.** Le bouton désactivé sans raison est le pire des cas : on ne sait pas quoi faire pour le débloquer.
- **Issue proposée :** « Remplacer les infobulles porteuses de sens par un texte visible ou une aide au toucher (bouton grisé d'abord) ». **P2, M.**

### I4 — Onglet Progression vide, sans un mot, tant qu'aucune zone n'est chargée
- **Observation.** `Dashboard.tsx:103`, `Objectifs.tsx:28`, `NextOuting.tsx:51`, `ItineraryList.tsx:345` rendent tous `null` sans zone : en compact, l'onglet Progression ne montre qu'« Affichage », « Installer » et le pied (`App.tsx:562,573-592`). L'onglet Sorties, lui, a un état vide (« Aucune trace pour l'instant », `TrackManager.tsx:284`). Déduit du code.
- **Personas.** Sylvie, Jeanine (« la première ouverture doit s'expliquer »).
- **Issue proposée :** « Progression : un état vide qui renvoie au choix d'une zone ». **P2, S.**

### I5 — « Trouver une sortie » est rangé sous Progression, au fond d'une liste, replié
- **Observation.** Le panneau de filtres est un `<details>` fermé (`DiscoveryFiltersPanel.tsx:92`) *dans* « Itinéraires (n) », quatrième section de **Progression** (`maquetteOnglets.ts:116-121`), sous Tableau de bord, Objectifs, Prochaine sortie. L'onglet qui s'appelle « Sorties » (👟) ne parle que des sorties faites. « Prochaine sortie » (`NextOuting.tsx:56`) et « Trouver une sortie » répondent à la même question (où aller ensuite) à deux endroits de l'onglet.
- **Jugement.** Le rangement « Progression = ce qui me reste » se défend ; le mot « sortie » dans deux onglets différents pour deux gestes opposés ne se défend pas (voir I8).
- **Personas.** Sylvie (« des balades autour de Saint-Étienne »), Nadia (pente, sol), Camille.
- **Issue proposée :** « Rendre “Trouver une sortie” atteignable en un geste (onglet ou entrée dédiée), et l'unir à “Prochaine sortie” ». **P2, M** (décision de rangement d'abord — Questions).

### I6 — En compact, changer d'onglet efface les filtres de « Trouver une sortie »
- **Observation.** Les filtres, la phrase, le tri et la recherche sont des `useState` locaux de `ItineraryList` (`ItineraryList.tsx:65-124`) ; en compact, une section hors de l'onglet actif **n'est pas montée** (`App.tsx:212-213,548-552`). Aller voir la Carte, ou toucher ▶ (qui bascule sur Sorties, `App.tsx:662-666`), puis revenir : tout est remis à zéro. Les filtres ne s'appliquent pas à la carte (aucune lecture dans `components/map/`). **Déduit du code, à confirmer à l'écran.**
- **Personas.** Nadia (trois critères posés à la main), Camille.
- **Issue proposée :** « Garder les filtres de découverte d'un onglet à l'autre (store, comme les réseaux de #322) ». **P2, S.**

### I7 — Deux chemins vers la fiche, de profondeurs différentes
- **Observation.** Un clic sur un tracé de la carte ouvre la fiche détail (`map/useMapInteractions.ts:47-59`). Un clic dans une liste (Itinéraires, Objectifs, Prochaine sortie, top 5, Mes itinéraires — `ItineraryList.tsx:494`, `Objectifs.tsx:72`, `NextOuting.tsx:72`, `Dashboard.tsx:258`, `CustomItineraries.tsx:165`) n'ouvre qu'une carte résumé, puis « Voir le détail (altimétrie, points d'intérêt) → » (`ItineraryCard.tsx:91-95`). Imprimer, Emporter, Exporter, « Je l'ai déjà fait » ne vivent que dans la fiche (`ItineraryDetail.tsx:388-441`).
- **Jugement.** Le résumé a sa raison (zoomer sans masquer la carte) ; mais le chemin de préparation passe toujours par lui, et le libellé du lien n'annonce ni l'impression ni l'emport.
- **Personas.** Jeanine (impression, cible en plus), Camille.
- **Issue proposée :** « Carte résumé : annoncer ce que la fiche contient (imprimer, emporter), ou ouvrir la fiche directement depuis les listes de préparation ». **P3, S.**

### I8 — Vocabulaire : même chose, plusieurs mots (paires relevées)
| Même chose | Mots employés | Où |
|---|---|---|
| un enregistrement GPS fait | « trace » / « sortie » | « Mes traces » (`TrackManager.tsx:134`) compte « N sorties » (`:322`), « Aucune sortie ne correspond » (`:330`) ; « Mes sorties » (`History.tsx:66`) |
| « sortie » | (a) marche faite, (b) marche à choisir | onglet « Sorties » + « Mes sorties » ≠ « Trouver une sortie » (`DiscoveryFiltersPanel.tsx:94`), « Prochaine sortie » (`NextOuting.tsx:56`) |
| bouton de géolocalisation | « Où suis-je ? » / « Ma position » | `DiscoveryFiltersPanel.tsx:374` vs `LocateButton.tsx:55` — **le texte d'aide nomme un bouton qui n'existe pas** |
| numéro d'itinéraire | « ref » / « numéro d'itinéraire » | `EmptyState.tsx:47` (« un ref »), `ItineraryList.tsx:371` vs `ZonePicker.tsx:310` |
| règle de comptage | « Précision de suivi GPS » / « tolérance » / « distance exacte » | `Settings.tsx:74,112,128`, `About.tsx:190` |
| le panneau | « panneau » / « Zones, traces et réglages » / onglets | `EmptyState.tsx:47` vs `core/poignee.ts:33` |
| « Enregistrer » | capter le GPS / télécharger un fichier / sauver un tracé | `Enregistreur.tsx:68`, `Backup.tsx:94`, `Dashboard.tsx:215`, `RouteDrawer.tsx:145` ; et « Exportez une sauvegarde » (`Backup.tsx:76`) pour le bouton « Enregistrer une sauvegarde » |
| un itinéraire emporté | « randonnée » / « itinéraire » | `OfflineBanner.tsx:97-100` vs `BoutonEmporter.tsx` |
- **Personas.** Théo, Sylvie, Jeanine.
- **Issue proposée :** « Glossaire d'interface : un mot par chose (trace/sortie, ref, position), garde dans `npm run textes` ». **P2 pour “Où suis-je ?” (S, texte faux) ; P3 pour le reste, M.**

### I9 — Doublons de texte sans garde (§4ter)
- **GR/GRP/PR** écrits deux fois : `About.tsx:100-135` à la main, `lib/networkDisplay.ts:172-186` en table. Aucune jumelle (`scripts/jumelles/02-reseaux.mjs` garde les couleurs, pas les définitions).
- **Calcul de la progression** : `About.tsx:188-200` écrit « 100 mètres » et « 50 m par défaut » en dur ; les constantes sont `STEP_METERS` et `DEFAULT_TOLERANCE_METERS` (`core/types.ts:308,311`). Seul le 28,5 km/h est gardé (`scripts/jumelles/14-vitesse-motorisee.mjs`). Le « 40 % » et les « trois points » : non vérifié s'ils sont gardés.
- **« Ce qui sort »** : `CeQuiSort.tsx:13-96` et `public/pourquoi.html:336-398`. `09-credits.mjs` ne garde que la phrase de crédit. Les deux textes ont déjà des formulations différentes (ex. Claude : « jamais une trace, une position, une date précise ni le nom de vos fichiers », `CeQuiSort.tsx:81-82`, contre « Jamais une trace ni une position », `pourquoi.html`).
- **Promesse de confidentialité** à six endroits : `App.tsx:399-402`, `EmptyState.tsx:70-74`, `Enregistreur.tsx:94-95`, `TrackManager.tsx:178-180`, `About.tsx:53-90`, `pourquoi.html`. **Écran allumé** : `Enregistreur.tsx:98-101` (« certains téléphones ») vs `About.tsx:70-72` (« dont Android »).
- **Issue proposée :** « Jumelles : définitions des réseaux, chiffres du calcul et “ce qui sort” entre About, networkDisplay et pourquoi.html ». **P2, M.**

### I10 — Le guide de démarrage disparaît pour toujours à la première donnée
- **Observation.** Guide et rappel dépendent de `guideDisponible` = aucune donnée (`core/affichage.ts:76-104`). Après une trace ou une zone, aucun chemin ne le rouvre ; À propos n'a pas de section « comment s'en servir » (`About.tsx`, sections listées au §1). Le guide lui-même ne nomme aucun onglet (`EmptyState.tsx:46-63`).
- **Personas.** Jeanine, Théo (une tâche complète sans aide).
- **Issue proposée :** « Rendre le guide de démarrage rouvrable depuis À propos, et y nommer les onglets ». **P3, S.**

### I11 — Deux pages d'aide qui s'ignorent, et « Pourquoi Sentiers » enfoui au téléphone
- **Observation.** À propos ne lie pas `pourquoi.html` ; la page ne renvoie qu'à `./` (`pourquoi.html:207,453`). En compact, le lien n'est plus qu'au pied du panneau, sous « Affichage » et « Installer » (`App.tsx:562-581`, `App.module.css:283-292`), à la fin de chaque onglet.
- **Jugement.** Tranché par Cédric le 31/10 pour l'en-tête (`App.tsx:393-398`) — ce constat ne le rouvre pas ; il demande seulement le lien croisé.
- **Issue proposée :** « Lier À propos et pourquoi.html dans les deux sens ». **P3, S.**

### I12 — Le fond départemental gris n'est expliqué qu'au fond d'À propos
- **Observation.** La légende dit « réseau balisé du Département » (`MapLegend.tsx:114-117`) ; que ces tronçons **ne comptent dans aucun pourcentage** n'est écrit que dans À propos › Données et licences (`ReseauxDepartementaux.tsx:46-79`). Le commentaire de la légende le reconnaît et le laisse à Cédric (`MapLegend.tsx:105-111`, #701).
- **Personas.** Marc (baliseur), Léa (collectivité), Bernard.
- **Issue proposée :** « Légende : dire que le réseau départemental ne compte pas ». **P3, S.** (question déjà ouverte, voir Questions.)

### I13 — Résultat d'un import annoncé sans dire où il se lit
- **Observation.** Après dépôt : « N traces importées. », effacé au bout d'un délai (`TrackManager.tsx:109-116`). Le pourcentage est dans un autre onglet (Progression) ou sur la poignée ; la carte colorée est sous la feuille. Les étoiles d'une sortie (`TrackManager.tsx:530-548`) n'ont aucune légende, leurs seuils 40/75 % (`core/affichage.ts:168`) n'apparaissent nulle part.
- **Personas.** Karim (« rentre de sortie »), Bernard.
- **Issue proposée :** « Après import : dire ce qui a avancé et où le lire ». **P3, S.**

### I14 — « Affichage » répété au bas de chaque onglet (jugement)
- **Observation.** `ModeSwitch` est hors de toute condition (`App.tsx:553-562`) : en compact il suit le contenu de Carte, Sorties et Progression, et ouvre Réglages. Choix délibéré (#576, Jeanine), pour que le mode simple ne soit pas un piège.
- **Jugement.** Le but est tenu ; le coût est un bloc de réglage dans trois onglets qui n'en sont pas. Pas d'issue proposée sans décision — voir Questions.

## 4. Workflow principal (compact, déduit du code)

```
[1 Zone]      Carte ─ poignée ─ Zone : commune | liste | grand itinéraire | numéro      (ZonePicker.tsx:130-330)
                 └─ bifurcation : « Voir un exemple » (démo, EmptyState.tsx:76-89) → bandeau → « Quitter »
                 └─ après chargement : feuille reste ouverte ; re-toucher Carte la replie (maquetteOnglets.ts:249)
[2 Réseau]    défaut automatique par zone (lisibilite.ts:56-112) ; changer = Progression › Itinéraires › cases  ← I1
[3 Traces]    Sorties › Mes traces › « Choisissez vos fichiers »       ou   ▶ sur la carte → Sorties › Enregistrer
                 └─ Mes itinéraires (même onglet) : cibles importées / « Tracer sur la carte » (exige une zone) ← I3
[4 Progression] poignée (%), Progression › Tableau de bord, Objectifs ; détail par trace dans Sorties › Mes traces ← I13
[5 Trouver]   Progression › (défiler) › Itinéraires › ▸ Trouver une sortie › filtres → clic ligne        ← I5, I6
[6 Préparer]  carte résumé → « Voir le détail » → fiche : Étapes, Profil, Points d'intérêt, Sous les pieds
                 → Imprimer · Emporter · Exporter GPX · Suivre comme objectif · Je l'ai déjà fait          ← I7
```
- **Étapes imposées.** Une zone est requise pour tout pourcentage (`Dashboard.tsx:103`) et pour tracer (`CustomItineraries.tsx:101`) ; l'import de traces ne l'est pas (une trace sans zone dit « n'a fait avancer aucun itinéraire… de la zone chargée », `TrackManager.tsx:521-522`). L'ordre zone → traces n'est imposé que par le guide (`EmptyState.tsx:46-59`).
- **Retours en arrière.** Retour ferme la fiche (`App.tsx:178-179`) ; choisir un itinéraire replie la feuille (`App.tsx:345-353`) — on revient à la liste par la poignée, filtres conservés **tant qu'on ne change pas d'onglet** (I6).
- **Allers-retours d'onglets** sur le chemin principal : Carte (zone) → Progression (réseau) → Sorties (traces) → Progression (résultat, trouver) → carte (fiche). Quatre changements pour un premier usage complet ; le n° 2 n'est pas annoncé (I1). Jugement : l'onglet Progression porte à la fois « ce que j'ai fait » et « où aller », ce qui oblige ce va-et-vient.
- **Mode simple.** Le chemin s'arrête à l'étape 4 : liste, filtres, objectifs, prochaine sortie et Mes itinéraires sont cachés (`core/affichage.ts:142-147`) ; la fiche reste atteignable par un clic sur la carte (`useMapInteractions.ts:58`). Cohérent avec #173.

## 5. Questions à choix pour Cédric

1. **Où vit « où aller ensuite » ?** (a) laisser « Trouver une sortie » + « Prochaine sortie » dans Progression, déplier « Trouver » par défaut ; (b) un cinquième onglet « Préparer » (le seuil de `maquetteOnglets.ts:86` porte sur les sections par onglet, pas sur le nombre d'onglets ; une barre de cinq reste à mesurer) ; (c) les déplacer sous Carte, qui ne porte que la zone.
2. **Commande des réseaux masqués (I1).** (a) légende cliquable sur la carte ; (b) une ligne « 3 GR masqués — afficher » sur la carte ; (c) cases dupliquées sous Zone dans l'onglet Carte.
3. **Mot pour un enregistrement fait (I8).** (a) « sortie » partout (renommer « Mes traces ») ; (b) « trace » pour le fichier, « sortie » pour la marche, et renommer « Trouver une sortie » en « Trouver un itinéraire » ; (c) laisser.
4. **Titre de la section Réglages (I2).** (a) deux sections « Comptage » + « Claude » ; (b) une section « Réglages » unique au titre neutre ; (c) garder « Précision de suivi GPS » et sortir seulement Claude.
5. **Fond départemental (I12, #701).** La légende dit-elle « ne compte pas » ? (a) oui, en toutes lettres ; (b) un lien vers À propos › Données ; (c) non.
6. **« Affichage » sur chaque onglet (I14).** (a) garder ; (b) seulement dans Réglages + un raccourci « mode simple actif — revenir » visible quand le mode simple est posé.
