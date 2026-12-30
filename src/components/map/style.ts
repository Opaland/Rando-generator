import type { FeatureCollection } from 'geojson'
import type {
  ExpressionSpecification,
  StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec'
import { POI_COLORS } from '../../lib/poiDisplay.ts'
import {
  NETWORK_COLORS,
  POSITION_COLOR,
} from '../../lib/networkDisplay.ts'
import {
  BLANC_BALISAGE,
  ENCRE,
  GRIS_VERT,
  PAPIER,
} from '../../lib/couleursPartagees.ts'
import {
  attributionHtml,
  IGN,
  OSM,
  OSM_FOND_ET_TRACES,
} from '../../lib/attribution.ts'
import { ORDRE_DES_RESEAUX } from '../../core/reseaux.ts'
import type { Itinerary, PointOfInterest } from '../../core/types.ts'
import { segmentsDeRevetement } from '../../core/revetement.ts'
import { ID_TRACE_PROVISOIRE } from '../../core/sortieEnCours.ts'
import {
  TERRAIN_COLORS,
  TERRAIN_TIRETS,
} from '../../lib/revetementDisplay.ts'

/**
 * Fond de carte, couches et utilitaires GeoJSON de la carte.
 *
 * Séparé du composant : ce sont des données et des fonctions pures, elles
 * n'ont pas besoin du cycle de vie de React — et les 150 lignes de
 * déclaration de couches noyaient la logique du composant (issue #9).
 */

export const IGN_TILES =
  'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'
export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/*
  Composées, plus recopiées (issue #386) : les morceaux vivent dans un seul
  fichier, d'où la feuille d'impression les tire aussi, et
  `tests/unit/creditsDesSources.test.ts` épingle les chaînes rendues au
  caractère près — toute retouche s'y voit, délibérée.

  Sans les PDIPR depuis le 11/11 (#668) : quatre départements crédités ici
  en permanence faisaient recouvrir « Ma position » par le crédit déplié, au
  téléphone en gros texte. Le crédit d'un PDIPR est posé sur la source
  `pdipr` quand son réseau est reçu et non vide (`store/reseauDeFond.ts`,
  `sourceCreditee.ts`).

  Ni la Métropole de Lyon ni la Province Nord depuis le 12/11 (#676), pour
  la même raison : leur crédit est posé sur la source `trails` quand une de
  leurs boucles y est peinte (`creditDesTracesPeints`).
*/
export const ATTRIBUTION = attributionHtml(IGN, OSM)
export const ATTRIBUTION_OSM = attributionHtml(OSM_FOND_ET_TRACES)

/**
 * La couleur d'un tracé, par réseau — **dérivée**, jamais énumérée (#412).
 *
 * Elle l'était, et il en manquait un : `INCONNU` n'était pas dans la liste et
 * tombait donc dans le repli. La carte peignait `#5a6b5d` là où la balise, la
 * légende et la barre de progression peignaient `#882a5a` — ΔE 56,2. Pire, ce
 * gris est à ΔE 13,9 du « dur » et 12,2 de l'« autre » des bandes de terrain,
 * soit **plus proche** que le gris neutre que #284 avait mesuré puis refusé
 * pour cette raison exacte.
 *
 * Cette table était la quatrième copie de la palette, à côté des trois que
 * `scripts/listes-jumelles.mjs` tient d'accord. Elle n'en est plus une : le
 * §4ter préfère une dérivation à une garde, parce qu'une dérivation ne peut
 * pas oublier.
 *
 * Le repli reste, parce que `match` en exige un — il ne couvre qu'une valeur
 * qui ne serait pas un réseau, ce que `mapdata` ne produit pas.
 */
const NETWORK_COLOR_MATCH = [
  'match',
  ['get', 'network'],
  ...ORDRE_DES_RESEAUX.flatMap((reseau) => [reseau, NETWORK_COLORS[reseau]]),
  GRIS_VERT,
  /*
    La conversion large, et ce qui la rachète.

    Le type de `match` chez MapLibre est un n-uplet : il exige nommément ses
    deux premières branches, et une liste construite par `flatMap` ne peut pas
    lui prouver qu'elle en contient au moins une. TypeScript refuse donc la
    conversion directe, et il a raison — c'est bien une réinterprétation.

    Ce que le compilateur ne vérifie plus, `tests/unit/reseauxSurLaCarte.test.ts`
    le vérifie à l'exécution : que la table est bien un `match`, que chaque
    réseau y est, avec sa couleur, et que le style entier passe le validateur
    officiel du style-spec. Une garde perdue se remplace, elle ne se raye pas.
  */
] as unknown as ExpressionSpecification

/**
 * Visibilité des tracés selon le zoom (issue #523, demande de Cédric).
 *
 * Avant ce palier, chaque couche portait une largeur fixe : à l'échelle
 * d'une région entière, tous les tracés se peignaient aussi épais qu'au
 * zoom le plus rapproché, et se recouvraient.
 *
 * Choix de présentation, posé au jugé et non mesuré (§2) :
 * - `ZOOM_TRACES_PLEINE_LARGEUR` (11) retrouve la largeur actuelle du
 *   **liseré** (`trails-casing`) ; en dessous, lui seul s'amincit. Le palier
 *   est posé par rapport à l'ancrage déjà présent dans `useMapCamera.ts`
 *   (zoom 15 pour « regarder un itinéraire sélectionné ») : sous 11, ce qui
 *   est à l'écran dépasse largement une seule sortie — c'est précisément la
 *   situation que #523 décrit (ex. « Auvergne-Rhône-Alpes, par
 *   département ») ;
 * - `ZOOM_DETAIL_REVETEMENT` (12), un palier au-dessus : la bande de
 *   revêtement, décalée de 3 px, ne se lit pas tant que le liseré lui-même
 *   n'a pas retrouvé sa taille normale.
 *
 * **`trails-base` et `trails-done` (et leurs sœurs `-grp`) gardent leur
 * largeur fixe**, bien qu'elles fassent partie des couches visuellement les
 * plus épaisses : ce sont aussi les seules couches cliquables
 * (`TRAILS_CLIQUABLES`, lues par `useMapInteractions.ts`), et MapLibre
 * calcule la zone cliquable d'une ligne à partir de sa largeur **rendue**.
 * Les amincir cassait le clic sur un tracé à faible zoom — mesuré : onze
 * tests e2e passant par `openDetailFromMap` ont rougi dès la première
 * tentative, tous pour la même raison (la fiche détail ne s'ouvrait plus).
 * Le liseré, lui, ne reçoit aucun gestionnaire de clic : l'amincir ne
 * retire aucune zone cliquable.
 *
 * Pistes écartées : un dégradé continu (`interpolate`) aurait demandé
 * plusieurs points de contrôle à justifier pour un gain non mesuré ; baisser
 * aussi `line-opacity` aurait ajouté un second nombre inventé pour le même
 * objectif (moins de poids visuel) déjà atteint par la largeur seule ;
 * élargir la zone de détection du clic indépendamment de la largeur rendue
 * (un `line-width` invisible plus large uniquement pour la détection)
 * aurait découplé ce qu'on voit de ce qu'on touche, une source de confusion
 * plus coûteuse que le gain visuel recherché ici.
 */
const ZOOM_TRACES_PLEINE_LARGEUR = 11
const ZOOM_DETAIL_REVETEMENT = 12

/** Étroit avant `ZOOM_TRACES_PLEINE_LARGEUR`, la largeur actuelle à partir de là. */
function largeurParZoom(
  etroite: number,
  pleine: number,
): ExpressionSpecification {
  return [
    'step',
    ['zoom'],
    etroite,
    ZOOM_TRACES_PLEINE_LARGEUR,
    pleine,
  ] as unknown as ExpressionSpecification
}

/**
 * Couches d'itinéraires « de base » — chacune a une soeur `-grp` depuis
 * #360 (le GRP y est filtré à part pour porter un tireté). Nommée plutôt
 * que recopiée (§4/§4ter) : `useMapInteractions.ts` en a besoin pour savoir
 * quelles couches interroger au clic, et une seconde liste à la main aurait
 * fini par oublier les soeurs `-grp`, exactement comme la première l'a fait.
 */
const COUCHES_DE_BASE = ['trails-base', 'trails-done'] as const

/** Les couches de base et leurs soeurs `-grp`, pour qui doit les interroger toutes. */
export const TRAILS_CLIQUABLES: readonly string[] = COUCHES_DE_BASE.flatMap(
  (id) => [id, `${id}-grp`],
)

export function baseStyle(tiles: string, attribution: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: [tiles],
        tileSize: 256,
        maxzoom: 18,
        attribution,
      },
      pdipr: { type: 'geojson', data: emptyCollection() },
      'pdipr-parcouru': { type: 'geojson', data: emptyCollection() },
      // Chaque chemin a son nom : la carte peut n'en changer que quelques-uns.
      trails: { type: 'geojson', data: emptyCollection(), promoteId: 'wayId' },
      'trails-done': { type: 'geojson', data: emptyCollection() },
      'trails-declares': { type: 'geojson', data: emptyCollection() },
      'trails-revetement': { type: 'geojson', data: emptyCollection() },
      tracks: { type: 'geojson', data: emptyCollection() },
      pois: { type: 'geojson', data: emptyCollection() },
      draw: { type: 'geojson', data: emptyCollection() },
      'draw-points': { type: 'geojson', data: emptyCollection() },
      'user-position': { type: 'geojson', data: emptyCollection() },
      'elevation-hover': { type: 'geojson', data: emptyCollection() },
    },
    layers: [
      { id: 'basemap', type: 'raster', source: 'basemap' },
      {
        /*
          Le réseau balisé du Département (PDIPR, #87) : un fond, pas des
          itinéraires — ni nom, ni fiche, ni clic. Ce que les traces en ont
          parcouru se compte à part et se peint juste au-dessus (#909).

          Posé juste au-dessus du fond de carte et sous tout le reste : là où
          un tracé OSM le recouvre, c'est le tracé suivi qu'on doit voir.
          GRIS_VERT est déjà peint ailleurs (le repli de la table des
          réseaux) : aucune couleur neuve à mesurer contre les vingt autres
          (#335). Trait fin et plein, pour ne ressembler ni à une trace
          importée (encre, pointillé), ni à un déclaré (tirets). Choix de
          présentation, tranché au jugement (§2) : rien de calculé n'en
          dépend.

          Fin de loin, plus franc de près : à 1,5 px partout, le réseau
          disparaissait à l'échelle de la marche — quatre lignes rendues
          autour de Culoz au zoom 14, aucune visible sur la capture
          (démonstration du sprint 2, réseau réel, 21/10). 3 px de près :
          visible, en retrait d'un tracé parcouru (4 px).

          Ce qui reste à marcher est à 0,65 d'opacité : à 0,45, ce fond le
          dominait trop (#675). Il reste à 2 px : à 3, il comblait les tirets
          du déclaré. Valeurs choisies au jugement (§2).
        */
        id: 'pdipr-reseau',
        type: 'line',
        source: 'pdipr',
        paint: {
          'line-color': GRIS_VERT,
          'line-width': largeurParZoom(1.5, 3),
          'line-opacity': 0.85,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        /*
          Ce que les traces ont parcouru du réseau du Département (#909).

          Même convention que `trails-base` et `trails-done` : le parcouru
          est le trait le plus épais et le plus opaque. L'encre plutôt que
          GRIS_VERT, parce qu'à 3 px et 0,85 d'opacité le fond est déjà
          presque aussi fort qu'un trait de 4 px de la même teinte : le
          parcouru ne s'en détachait pas. ENCRE est la couleur des traces
          importées, posées par-dessus en pointillé : un pointillé seul dit
          « j'y suis passé », un trait plein dessous dit « et c'était un
          chemin balisé ». Choix de présentation, tranché au jugement (§2) ;
          aucune couleur neuve (#335).

          Sous les tracés OSM, comme le fond : là où un itinéraire compté
          passe au même endroit, c'est lui qu'on doit voir.
        */
        id: 'pdipr-parcouru',
        type: 'line',
        source: 'pdipr-parcouru',
        paint: {
          'line-color': ENCRE,
          'line-width': largeurParZoom(3, 4),
          'line-opacity': 0.95,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        // Liseré blanc sous les tracés : sans lui, un trait rouge sur un fond
        // topographique chargé devient illisible en plein soleil. Deux couches
        // superposées (large clair dessous, colorée dessus) — c'est la
        // technique de « casing », line-gap-width ferait tout autre chose.
        id: 'trails-casing',
        type: 'line',
        source: 'trails',
        paint: {
          'line-color': BLANC_BALISAGE,
          'line-width': largeurParZoom(3, 6),
          'line-opacity': 0.85,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        id: 'trails-base',
        type: 'line',
        source: 'trails',
        // Le GRP a sa propre couche juste en dessous (issue #360) : filtré
        // d'ici pour ne pas être peint deux fois.
        filter: ['!=', ['get', 'network'], 'GRP'],
        paint: {
          // Coloré par réseau (comme les tronçons parcourus, en plus discret)
          // dès le chargement de la zone : sans ça, rien ne distingue un GR
          // d'un PR tant qu'on n'a pas de trace GPS pour le prouver.
          'line-color': NETWORK_COLOR_MATCH,
          'line-width': 2,
          'line-opacity': 0.65,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        /*
          GR et GRP se confondent en vision deutéranope (ΔE 6,9, issue #360)
          — la couleur seule ne les distingue pas pour un homme sur douze. La
          couleur ne bouge pas ici : la changer demanderait de la revérifier
          contre les vingt autres couleurs peintes, comme #335 l'a fait pour
          le réseau international, et ce travail n'est pas fait.

          GRP se distingue donc par la **forme**, comme le revêtement
          « autre » et l'itinéraire déclaré avant lui. `line-dasharray` ne
          prend pas d'expression pilotée par une propriété chez MapLibre
          (contrairement à `line-color`) : impossible de trancher au sein
          d'une seule couche « par réseau ». Le remède est donc le même que
          pour le revêtement — deux couches filtrées, pas une table de plus.
        */
        id: 'trails-base-grp',
        type: 'line',
        source: 'trails',
        filter: ['==', ['get', 'network'], 'GRP'],
        paint: {
          'line-color': NETWORK_COLOR_MATCH,
          'line-width': 2,
          'line-opacity': 0.65,
          'line-dasharray': [4, 2],
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        /*
          Le terrain, en bande le long du tracé (demande du 24/08).

          Le revêtement n'existait que dans le profil altimétrique — c'est-à-
          dire seulement quand on ouvre une fiche, et seulement en regardant
          ailleurs que la carte. « Il faudrait également avoir la couleur du
          terrain sur la carte », et c'était juste : ce qu'on a sous les
          pieds se décide en regardant où l'on va.

          **Une bande décalée, et non le tracé recoloré.** La couleur du
          tracé dit le réseau — c'est le code le plus ancien de
          l'application, celui qu'on lit sur les arbres. La remplacer par le
          revêtement échangerait une information contre une autre. Le décalage
          reprend le vocabulaire du profil, où la bande court sous la courbe
          sans la remplacer.

          Trois pixels sous le tracé : assez pour se lire au zoom où l'on
          regarde un sentier, assez peu pour rester attaché à lui.
        */
        id: 'trails-revetement',
        type: 'line',
        source: 'trails-revetement',
        filter: ['!=', ['get', 'tirets'], true],
        minzoom: ZOOM_DETAIL_REVETEMENT,
        paint: {
          'line-color': ['get', 'couleur'] as unknown as ExpressionSpecification,
          'line-width': 2.5,
          'line-offset': 4,
          'line-opacity': 0.85,
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        /*
          « Autre revêtement » : la même bande, en tirets.

          Cette famille est une valeur qu'OpenStreetMap connaît mais que la
          table ne classe pas. Son travail est d'avoir l'air neutre — donc
          d'être grise, donc d'être proche du gris de « dur ». Trois essais
          l'ont confirmé : la rapprocher assez pour être distinguée lui
          faisait perdre sa neutralité.

          Elle se distingue donc par la **forme**, ce qui tient sans la
          couleur — pour qui ne sépare pas les gris comme pour qui regarde au
          soleil. C'est la même distinction que le témoin d'enregistrement,
          plein en marche et creux en pause.
        */
        id: 'trails-revetement-autre',
        type: 'line',
        source: 'trails-revetement',
        filter: ['==', ['get', 'tirets'], true],
        minzoom: ZOOM_DETAIL_REVETEMENT,
        paint: {
          'line-color': ['get', 'couleur'] as unknown as ExpressionSpecification,
          'line-width': 2.5,
          'line-offset': 4,
          'line-opacity': 0.85,
          'line-dasharray': [3, 3],
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        /*
          Les itinéraires déclarés parcourus (issue #158).

          Trait **discontinu**, dans la couleur de leur réseau : mesuré =
          plein, déclaré = pointillé. Le figuré distingue, la couleur
          continue de dire le réseau — ajouter un jeton de couleur pour
          « déclaré » referait l'erreur relevée par l'audit global, où deux
          couleurs étaient nées entre deux sprints sans décision.

          Posée sous `trails-done` dans l'ordre des couches : là où les deux
          se superposent, c'est le mesuré qu'on doit voir.
        */
        id: 'trails-declares',
        type: 'line',
        source: 'trails-declares',
        paint: {
          'line-color': NETWORK_COLOR_MATCH,
          'line-width': 3,
          'line-opacity': 0.8,
          'line-dasharray': [2, 2],
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        id: 'trails-done',
        type: 'line',
        source: 'trails-done',
        // Même scission que trails-base, même raison (#360).
        filter: ['!=', ['get', 'network'], 'GRP'],
        paint: {
          'line-color': NETWORK_COLOR_MATCH,
          'line-width': 4,
          'line-opacity': 0.95,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        id: 'trails-done-grp',
        type: 'line',
        source: 'trails-done',
        filter: ['==', ['get', 'network'], 'GRP'],
        paint: {
          'line-color': NETWORK_COLOR_MATCH,
          'line-width': 4,
          'line-opacity': 0.95,
          'line-dasharray': [4, 2],
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        id: 'trails-selected',
        type: 'line',
        source: 'trails',
        filter: ['==', ['get', 'itineraryId'], -1],
        paint: {
          'line-color': ENCRE,
          'line-width': 6,
          'line-opacity': 0.35,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        /*
          Les tronçons qu'OpenStreetMap marque fermés (#1103) : des barres en
          travers du tracé, comme une barrière. La **forme** porte le sens
          (#360), et l'encre n'ajoute aucune couleur (#335).

          Ce sont les tirets d'une ligne bien plus large que le tracé : le
          motif se compte en largeurs, donc 0,2 fait une barre de 2,4 px tous
          les 9,6 px. Au-dessus du parcouru et de la sélection : y être déjà
          passé ne rouvre pas le chemin. Largeurs tranchées au jugement (§2).
        */
        id: 'trails-fermes',
        type: 'line',
        source: 'trails',
        filter: ['==', ['get', 'ferme'], true],
        paint: {
          'line-color': ENCRE,
          'line-width': largeurParZoom(8, 12),
          'line-dasharray': [0.2, 0.6],
        },
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
      },
      {
        // Traces importées, montrées pour mémoire : la sortie en cours
        // (issue #501) a sa propre couche ci-dessous, plus appuyée — ce
        // n'est pas une trace de contexte, c'est la seule ligne qu'on suit
        // en marchant.
        id: 'tracks',
        type: 'line',
        source: 'tracks',
        filter: ['!=', ['get', 'trackId'], ID_TRACE_PROVISOIRE],
        paint: {
          'line-color': ENCRE,
          'line-width': 1.5,
          'line-opacity': 0.65,
          'line-dasharray': [1, 2],
        },
      },
      {
        // La sortie en cours, dans la couleur du point de position
        // (`user-position`) juste au-dessus : c'est le même objet vu deux
        // fois — où je suis, et par où j'y suis venu — et les deux doivent
        // se lire d'un coup d'œil, gantée et au soleil (persona Sylvie).
        // Trait plein, pas de tireté : contrairement à une trace importée,
        // celle-ci n'est pas un repère de fond.
        id: 'tracks-en-cours',
        type: 'line',
        source: 'tracks',
        filter: ['==', ['get', 'trackId'], ID_TRACE_PROVISOIRE],
        paint: {
          'line-color': POSITION_COLOR,
          'line-width': 5,
          'line-opacity': 0.9,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        id: 'pois',
        type: 'circle',
        source: 'pois',
        paint: {
          'circle-radius': 6,
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2,
          'circle-stroke-color': PAPIER,
        },
      },
      {
        id: 'draw-line',
        type: 'line',
        source: 'draw',
        paint: {
          'line-color': ENCRE,
          'line-width': 5,
          'line-opacity': 0.9,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      },
      {
        id: 'draw-points',
        type: 'circle',
        source: 'draw-points',
        paint: {
          'circle-radius': 6,
          'circle-color': PAPIER,
          'circle-stroke-width': 3,
          'circle-stroke-color': ENCRE,
        },
      },
      {
        // Point survolé sur le profil altimétrique : le lien entre « ça
        // grimpe » et « ça grimpe *là* ».
        id: 'elevation-hover',
        type: 'circle',
        source: 'elevation-hover',
        paint: {
          'circle-radius': 6,
          /*
            Ce point valait `#c1272d` : un rouge qui ne correspondait à aucun
            jeton, à huit unités de clarté du rouge de balisage. Personne ne
            l'avait choisi contre lui — il avait été tapé, une fois, et
            recopié nulle part ailleurs. Le repère du profil et le tracé
            qu'il désigne sont le même objet vu deux fois : ils sont
            maintenant de la même couleur.
          */
          'circle-color': NETWORK_COLORS.GR,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': BLANC_BALISAGE,
        },
      },
      {
        // Position de l'utilisateur, au-dessus de tout le reste.
        id: 'user-position',
        type: 'circle',
        source: 'user-position',
        paint: {
          'circle-radius': 7,
          'circle-color': POSITION_COLOR,
          // Creux de couleur quand la position date d'avant une perte de
          // signal (#954) ; le texte à côté le dit aussi.
          'circle-opacity': ['case', ['boolean', ['get', 'ancienne'], false], 0.35, 1],
          'circle-stroke-width': 3,
          'circle-stroke-color': BLANC_BALISAGE,
        },
      },
    ],
  }
}

export function emptyCollection(): FeatureCollection {
  return { type: 'FeatureCollection', features: [] }
}

/** Échappe le HTML — les noms de POI viennent d'OSM, jamais fiables tels quels. */
/**
 * Échappe une chaîne destinée à du HTML.
 *
 * Écrit à la main plutôt qu'en passant par `textContent`/`innerHTML` : cette
 * fonction n'a alors plus besoin d'un document, donc elle s'éprouve en test
 * unitaire — et elle échappe aussi les guillemets, ce que le détour par le
 * DOM ne faisait pas.
 */
const ENTITES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (caractere) => ENTITES[caractere] ?? caractere)
}

export function poisToGeoJSON(pois: PointOfInterest[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: pois.map((poi) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [poi.lon, poi.lat] },
      properties: {
        name: poi.name,
        kind: poi.kind,
        capacity: poi.details.capacity,
        color: POI_COLORS[poi.kind],
      },
    })),
  }
}

/**
 * Le terrain d'un itinéraire, prêt à peindre.
 *
 * La couleur est calculée ici plutôt que dans une expression MapLibre : le
 * code couleur vit dans `lib/revetementDisplay.ts`, avec ses règles
 * mesurées, et une table `match` recopiée dans le style aurait été la
 * cinquième copie que CLAUDE.md §4 décrit.
 *
 * `null` ne se peint pas — l'inconnu n'a pas de couleur, et deux tiers d'un
 * parcours n'ont pas de revêtement renseigné. Peindre l'ignorance la ferait
 * passer pour une valeur.
 */
export function revetementToGeoJSON(
  itineraries: Itinerary[],
): FeatureCollection {
  const features: FeatureCollection['features'] = []
  for (const itin of itineraries) {
    for (const segment of segmentsDeRevetement(itin)) {
      const couleur = TERRAIN_COLORS[segment.famille]
      if (couleur === null) continue
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: segment.coords },
        properties: {
          famille: segment.famille,
          origine: segment.origine,
          couleur,
          tirets: TERRAIN_TIRETS.includes(segment.famille),
        },
      })
    }
  }
  return { type: 'FeatureCollection', features }
}
