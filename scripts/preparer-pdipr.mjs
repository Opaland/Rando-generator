/*
  Prépare un PDIPR départemental pour l'embarquer avec le site (issue #87).

    npm run pdipr            (l'Isère)
    npm run pdipr -- ain     (l'Ain, depuis le 21/10, #574)
    npm run pdipr -- rhone chemin/PDIPR_GRAPHE_CHEMIN.shp
                             (le Rhône, depuis le 09/11 : reçu par courriel,
                             sans adresse publique — voir `sources-pdipr.mjs`)
    npm run pdipr -- puy-de-dome
                             (le Puy-de-Dôme, depuis le 10/11 : WFS du CRAIG)
    npm run pdipr -- haute-savoie chemin/Randonnée-Hte-Savoie-PDIPR74-2023.shp
                             (la Haute-Savoie, depuis le 23/11 : le .shp du zip
                             publié sur data.gouv.fr)
    npm run pdipr -- savoie  (la Savoie, depuis le 23/11 : le KML publié sur
                             data.gouv.fr, lu par `core/kml.ts`)
    npm run pdipr -- allier chemin/PDIPR_CD03_2019.shp
                             (l'Allier, depuis le 02/12 : le .shp du zip 2020
                             publié par Madada sur data.gouv.fr)
    npm run pdipr -- haute-garonne
                             (la Haute-Garonne, depuis le 07/12 : l'export
                             GeoJSON du portail du Département)
    npm run pdipr -- gers    (le Gers, depuis le 08/12 : même chemin)
    npm run pdipr -- loiret chemin/PDIPR_ITINERAIRES.shp
                             (le Loiret, depuis le 10/12 : le .shp du zip
                             publié sur data.gouv.fr)
    npm run pdipr -- alpes-de-haute-provence
                             (depuis le 10/12 : le WFS de datasud)
    npm run pdipr -- doubs   (le Doubs, depuis le 12/12 : l'export GeoJSON
                             du portail du Département, en ODbL)
    npm run pdipr -- eure-et-loir
                             (depuis le 14/12 : l'export GeoJSON du portail
                             du Département)
    npm run pdipr -- hauts-de-seine
                             (depuis le 15/12 : même chemin)
    npm run pdipr -- gard    (depuis le 16/12 : trois GeoJSON de data.gouv.fr,
                             en Lambert-93, reprojetés à la lecture)
    npm run pdipr -- dordogne
                             (depuis le 21/12 : deux GeoJSON de data.gouv.fr,
                             boucles et liaisons, en WGS84)
    npm run pdipr -- cotes-d-armor
                             (depuis le 22/12 : l'export GeoJSON du portail
                             du Département)
    npm run pdipr -- pas-de-calais chemin/pdipr.shp
                             (depuis le 26/12 : le zip de Madada, ouvert)
    npm run pdipr -- finistere
                             (depuis le 25/12 : le WFS de GeoBretagne, en
                             Lambert-93)
    npm run pdipr -- loire-atlantique
                             (depuis le 27/12 : l'export GeoJSON du portail
                             du Département)
    npm run pdipr -- saone-et-loire chemin/l_axe_rando_71.shp
                             (depuis le 30/12 : le .shp du zip publié sur
                             IDéO BFC)
    npm run pdipr -- drome   (depuis le 30/12 : le WFS du Département)
    npm run pdipr -- calvados
                             (depuis le 30/12 : le GeoJSON du Département)
    npm run pdipr -- loir-et-cher
                             (depuis le 29/12)
    npm run pdipr -- pyrenees-atlantiques
                             (depuis le 29/12)
    npm run pdipr -- maine-et-loire
                             (depuis le 28/12)
    npm run pdipr -- indre-et-loire
                             (depuis le 28/12)
    npm run pdipr -- herault
                             (depuis le 28/12)
    npm run pdipr -- charente
                             (depuis le 28/12)

  L'Ain suit les mêmes deux réglages que l'Isère ci-dessous, et la règle de
  diffusion de son jeu (`retenir`, `core/pdipr.ts`) : seules les boucles que
  le Département marque diffusables sont embarquées.

  À relancer quand le Département republie (le jeu dit sa date de mise à
  jour : `modified`, 18/10 à l'extraction) ; le fichier produit porte la sienne.

  L'export brut (opendata.isere.fr, Licence Ouverte 2.0, © Département de
  l'Isère) pèse 25,6 Mo pour 16 862 tronçons et 560 215 points, mesuré le
  18/10. Trop lourd pour être servi tel quel à un téléphone : on ne garde que
  la géométrie, simplifiée et arrondie.

  Les deux réglages ont été tranchés au jugement, comme des seuils de
  présentation (CLAUDE.md §2), quand le réseau de fond n'entrait dans aucun
  calcul. **Ce n'est plus vrai depuis #909** (26/12) : ce que les traces en
  parcourent est apparié et mesuré sur cette géométrie simplifiée
  (`src/core/reseauParcouru.ts`). Un écart de 5 m reste dix fois sous la
  tolérance d'appariement par défaut (50 m), mais son effet sur les
  longueurs comptées n'a pas été mesuré : à faire avant de resserrer ou de
  relâcher l'un des deux.

  - **Simplification à 5 m** (Douglas-Peucker). Mesuré sur l'export du 18/10 :
    2 m → 3,6 Mo ; 5 m → 2,4 Mo (770 Ko compressé) ; 10 m → 1,8 Mo. À 5 m, un
    tracé reste collé au sentier du fond IGN au zoom où on le regarde ; 10 m
    commence à couper les lacets. Écarté : 2 m, une fois et demie plus lourd
    pour un écart invisible à l'écran.
  - **Cinq décimales** (~1,1 m) : en deçà de la simplification, donc sans
    effet visible ; au-delà, des octets pour rien.
*/
import { writeFileSync } from "node:fs";
import { jeuPdiprPour, parseReseauPdipr } from "../src/core/pdipr.ts";
import { SOURCES_PDIPR, exportBrut, zoneDemandee } from "./sources-pdipr.mjs";

const ZONE = zoneDemandee(process.argv[2], "isere");
const SOURCES = SOURCES_PDIPR;
const JEU = jeuPdiprPour(ZONE);
const CIBLE = `public/${JEU.fichier}`;
const TOLERANCE_M = 5;
const DECIMALES = 5;

function simplifier(points, toleranceM) {
  if (points.length < 3) return points;
  const kx = 111195 * Math.cos((points[0][1] * Math.PI) / 180);
  const ky = 111195;
  const xy = points.map(([lon, lat]) => [lon * kx, lat * ky]);
  const garde = new Array(points.length).fill(false);
  garde[0] = garde[points.length - 1] = true;
  const pile = [[0, points.length - 1]];
  while (pile.length > 0) {
    const [a, b] = pile.pop();
    const [ax, ay] = xy[a];
    const [bx, by] = xy[b];
    const dx = bx - ax;
    const dy = by - ay;
    const longueur = Math.hypot(dx, dy);
    let pire = -1;
    let indice = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i];
      const d =
        longueur > 0
          ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / longueur
          : Math.hypot(px - ax, py - ay);
      if (d > pire) {
        pire = d;
        indice = i;
      }
    }
    if (pire > toleranceM) {
      garde[indice] = true;
      pile.push([a, indice], [indice, b]);
    }
  }
  return points.filter((_, i) => garde[i]);
}

const arrondi = (v) => Number(v.toFixed(DECIMALES));

const brut = await exportBrut(ZONE, process.argv[3]);

/*
  Une seule entité MultiLineString plutôt qu'une par tronçon : l'enveloppe
  `{"type":"Feature","properties":{},"geometry":…}` répétée 17 415 fois
  pesait 1,4 Mo à elle seule (3,9 Mo contre 2,4, mesuré le 18/10), pour une
  information — « ceci est un tronçon » — que la géométrie dit déjà.
  `parseReseauPdipr` la redécoupe en lignes à la lecture.
*/
/*
  Le filtre est celui de la lecture (`parseReseauPdipr`, emprise comprise) :
  on n'embarque pas les octets d'un tronçon que la carte écarterait. Le
  18/10, il retire les 2 102 tronçons de Grenoble-Alpes Métropole, reprojetés
  au large de l'Afrique dans l'export lui-même — voir `EMPRISE_ISERE`.
*/
const lus = parseReseauPdipr(brut, JEU.emprise, JEU.retenir);
const brutes = (brut.features ?? []).reduce(
  (total, f) =>
    total +
    // Un objet sans géométrie n'est pas une ligne : le compter ferait croire
    // à des lignes écartées (« 714 retenues sur 718 » pour le Gers, 08/12).
    (f.geometry?.type === "MultiLineString"
      ? f.geometry.coordinates.length
      : f.geometry
        ? 1
        : 0),
  0,
);
const lignesSimplifiees = [];
let points = 0;
for (const { geometry } of lus.features) {
  const simple = simplifier(geometry.coordinates, TOLERANCE_M).map(
    ([lon, lat]) => [arrondi(lon), arrondi(lat)],
  );
  if (simple.length < 2) continue;
  points += simple.length;
  lignesSimplifiees.push(simple);
}

/*
  Zéro ligne, c'est un export qui a changé de forme (un champ renommé, une
  reprojection changée, #669) : écrire le fichier remplacerait le réseau
  embarqué par un réseau vide, sans rien dire. On s'arrête avant.
*/
if (lignesSimplifiees.length === 0) {
  throw new Error(`${ZONE} : aucune ligne retenue sur ${brutes} — ${CIBLE} n'est pas réécrit`);
}

const sortie = {
  type: "FeatureCollection",
  source: SOURCES[ZONE].source,
  extrait: new Date().toISOString().slice(0, 10),
  features: [
    {
      type: "Feature",
      properties: {},
      geometry: { type: "MultiLineString", coordinates: lignesSimplifiees },
    },
  ],
};
writeFileSync(CIBLE, JSON.stringify(sortie));
console.log(
  `${CIBLE} : ${lignesSimplifiees.length} lignes retenues sur ${brutes}, ` +
    `${points} points, ` +
    `${Math.round(JSON.stringify(sortie).length / 1024)} Ko.`,
);
