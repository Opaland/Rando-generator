/*
  D'où viennent les PDIPR départementaux : l'adresse de l'export et la ligne
  de source qui l'accompagne. Partagé par `preparer-pdipr.mjs` (qui les
  embarque) et `recouvrement-pdipr-osm.mjs` (qui les mesure contre
  OpenStreetMap) : deux listes d'adresses recopiées finissent par diverger
  (CLAUDE.md §4).
*/
export const SOURCES_PDIPR = {
  isere: {
    url:
      "https://opendata.isere.fr/api/explore/v2.1/catalog/datasets/" +
      "plan-departemental-des-itineraires-de-promenades-et-de-randonnees-departement-de" +
      "/exports/geojson",
    source: "Département de l'Isère — PDIPR, Licence Ouverte 2.0",
    // Le nom de la zone administrative, tel que l'application l'interroge
    // (`core/overpass.ts`, AURA_DEPARTEMENTS).
    nom: "Isère",
  },
  ain: {
    url:
      "https://departement-ain.opendata.arcgis.com/api/download/v1/items/" +
      "09837461f2e146fda2fafc7aa0698a10/geojson?layers=101",
    source: "Département de l'Ain — PDIPR itinéraire, Licence Ouverte 2.0",
    nom: "Ain",
  },
  /*
    Le Rhône, le 09/11 : datARA ne livre son export que par panier, et
    rendait 403 le 22/10 (#20, #87). Le Département a envoyé le jeu par
    courriel le 06/11 — un shapefile en Lambert-93, sans métadonnées —, et
    Cédric a confirmé ce jour la Licence Ouverte 2.0. Il n'y a donc pas
    d'adresse à télécharger : le fichier se donne sur la ligne de commande.
    Les deux classements du jeu (« Réseau touristique » et « Réserve ») sont
    gardés, décision de Cédric du 09/11.
  */
  rhone: {
    shapefile: "Lambert-93",
    source: "Département du Rhône — PDIPR, Licence Ouverte 2.0",
    nom: "Rhône",
  },
  /*
    Le Puy-de-Dôme, le 10/11 : le CRAIG (Centre régional Auvergne-Rhône-Alpes
    de l'information géographique) publie le jeu du Département en WFS
    public, reprojeté en WGS84 par le serveur — pas de lecteur à écrire pour
    le GeoPackage Lambert-93 du même jeu. « Licence Ouverte / Open Licence »
    et mention obligatoire « CD63-2026 », lues le 10/11 sur la fiche de
    métadonnées du CRAIG (FR-226300010-PDIPR-2016) ; elle renvoie au texte
    Etalab de 2011, la version 1.0, et data.gouv.fr la moissonne en `fr-lo`.
  */
  "puy-de-dome": {
    url:
      "https://ids.craig.fr/wxs/public/wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature" +
      "&TYPENAMES=public:CD63_2026_ITINERAIRES_PDIPR_DEPT63" +
      "&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326",
    source: "Département du Puy-de-Dôme (CD63-2026) — PDIPR, Licence Ouverte 1.0",
    nom: "Puy-de-Dôme",
  },
  /*
    La Haute-Savoie, le 23/11 : le Conseil départemental publie son PDIPR
    2023 sur data.gouv.fr, en Licence Ouverte 2.0, dans un zip de
    shapefiles Lambert-93 (« randonne-pedestre-haute-savoie.zip »). Le zip
    n'est pas une adresse que `exportBrut` sait lire : on le télécharge, on
    l'ouvre, et le `.shp` se donne sur la ligne de commande, comme le Rhône.
  */
  "haute-savoie": {
    shapefile: "Lambert-93",
    source: "Département de la Haute-Savoie — PDIPR 2023, Licence Ouverte 2.0",
    nom: "Haute-Savoie",
  },
  /*
    La Savoie, le 23/11 : le Département publie « PDIPR73 » sur data.gouv.fr
    (mis à jour le 26/01/2022), en Licence Ouverte (`fr-lo`, la version 1.0),
    et seulement en KML — du WGS84, que `core/kml.ts` lit sans reprojeter.
    Le fichier s'appelle « diffpub » : c'est la diffusion publique du jeu.
  */
  savoie: {
    url:
      "https://static.data.gouv.fr/resources/" +
      "pdipr73-plan-departemental-des-itineraires-de-promenade-et-de-randonnee/" +
      "20220126-100902/pdipr-042020-diffpub.kml",
    format: "kml",
    source: "Département de la Savoie — PDIPR73, Licence Ouverte 1.0",
    nom: "Savoie",
  },
  /*
    L'Allier, le 02/12 : la copie 2020 du jeu du Département, obtenue par une
    demande CADA et publiée par Madada sur data.gouv.fr en Licence Ouverte 2.0
    (« pdipr202001.zip ») — retenue par Cédric le 02/12 (#683) ; le jeu 2024
    du CRAIG interdit l'usage commercial. Le zip n'est pas une adresse que
    `exportBrut` sait lire : on l'ouvre, et le `.shp` se donne sur la ligne de
    commande, comme le Rhône et la Haute-Savoie.
  */
  allier: {
    shapefile: "Lambert-93",
    source: "Département de l'Allier — PDIPR 2020 (copie Madada, data.gouv.fr), Licence Ouverte 2.0",
    nom: "Allier",
  },
  /*
    La Haute-Garonne, le 07/12 : le Conseil départemental publie son PDIPR
    sur son portail Opendatasoft, en Licence Ouverte 2.0 (`license` de la
    fiche du portail, lue le 07/12 ; data.gouv.fr la moissonne en `lov2`).
    L'export GeoJSON est en WGS84 : le chemin `url`, comme l'Isère.
  */
  "haute-garonne": {
    url:
      "https://data.haute-garonne.fr/api/explore/v2.1/catalog/datasets/" +
      "itineraires-promenades-randonnees-haute-garonne/exports/geojson",
    source: "Département de la Haute-Garonne — PDIPR, Licence Ouverte 2.0",
    nom: "Haute-Garonne",
  },
  /*
    Le Gers, le 08/12 : le Département publie les itinéraires inscrits à son
    PDIPR sur son portail Opendatasoft, en Licence Ouverte 2.0 (`license` de
    la fiche du portail, lue le 08/12). Export GeoJSON en WGS84 : le chemin
    `url`.
  */
  gers: {
    url:
      "https://data.gers.fr/api/explore/v2.1/catalog/datasets/" +
      "itineraires-de-randonnee-inscrits-au-plan-departemental-des-itineraires-de-prome/exports/geojson",
    source: "Département du Gers — PDIPR, Licence Ouverte 2.0",
    nom: "Gers",
  },
  /*
    Le Loiret, le 10/12 : le Département publie les itinéraires de petite
    randonnée de son PDIPR sur data.gouv.fr, en Licence Ouverte 2.0 (`lov2`,
    et « Licence Ouverte v2.0 » dans le DCAT du Département). La ressource est
    un zip de shapefile Lambert-93, servi par un serveur DCAT : on l'ouvre, et
    le `.shp` se donne sur la ligne de commande, comme le Rhône.
  */
  loiret: {
    shapefile: "Lambert-93",
    source: "Département du Loiret — PDIPR (itinéraires de petite randonnée), Licence Ouverte 2.0",
    nom: "Loiret",
  },
  /*
    Les Alpes-de-Haute-Provence, le 10/12 : une sélection de 88 parcours du
    PDIPR (2018), publiée par le Département sur data.gouv.fr en Licence
    Ouverte 2.0 (`lov2`, organisation du Département ; la fiche datasud
    demande une connexion) et servie en WFS public par datasud, reprojetée en
    WGS84 par le serveur : le chemin `url`, comme le Puy-de-Dôme.
  */
  "alpes-de-haute-provence": {
    url:
      "https://www.datasud.fr/geoserver/conseil-departemental-des-alpes-de-haute-provence/ows" +
      "?service=WFS&version=1.0.0&request=GetFeature" +
      "&typeName=conseil-departemental-des-alpes-de-haute-provence:cd04_selection-parcours_pdipr__2018.zip" +
      "&outputFormat=application/json&srsName=EPSG:4326",
    source: "Département des Alpes-de-Haute-Provence — PDIPR (sélection de parcours, 2018), Licence Ouverte 2.0",
    nom: "Alpes-de-Haute-Provence",
  },
  /*
    Le Doubs, le 11/12 : les sentiers inscrits au PDIPR, publiés par le
    Département (« CD25 ») sur son portail en Open Database License (ODbL) —
    cinq objets MultiLineString en WGS84 : le chemin `url`.
  */
  doubs: {
    url: "https://opendata.doubs.fr/api/explore/v2.1/catalog/datasets/sentiers-pdipr/exports/geojson",
    source: "Département du Doubs — sentiers inscrits au PDIPR, Open Database License (ODbL)",
    nom: "Doubs",
  },
  /*
    L'Eure-et-Loir, le 14/12 : le PDIPR (chemins inscrits par les communes),
    publié par le Département (« CD28 ») sur son portail data.eurelien.fr en
    Licence Ouverte 2.0 — 2 301 LineString en WGS84 : le chemin `url`.
  */
  "eure-et-loir": {
    url: "https://data.eurelien.fr/api/explore/v2.1/catalog/datasets/pdipr/exports/geojson",
    source: "Département d'Eure-et-Loir — PDIPR (chemins inscrits), Licence Ouverte 2.0",
    nom: "Eure-et-Loir",
  },
  /*
    Les Hauts-de-Seine, le 15/12 : le PDIPR (2019), publié par le
    Département sur son portail en Licence Ouverte 1.0 (adresse de licence de
    la fiche) — 1 549 LineString en WGS84 : le chemin `url`.
  */
  "hauts-de-seine": {
    url:
      "https://opendata.hauts-de-seine.fr/api/explore/v2.1/catalog/datasets/" +
      "plan-departemental-des-itineraires-de-promenade-et-de-randonnee-pdipr/exports/geojson",
    source: "Département des Hauts-de-Seine — PDIPR (2019), Licence Ouverte 1.0",
    nom: "Hauts-de-Seine",
  },
  /*
    Le Gard, le 16/12 : le PDIPR en trois jeux du Département sur
    data.gouv.fr — PR, GR de Pays, GR —, tous en Licence Ouverte 2.0 (`lov2`)
    et mis à jour le 31/12/2025. Trois adresses (`urls`), et trois GeoJSON
    publiés en Lambert-93 (`crs` EPSG:2154) plutôt qu'en WGS84 : la
    `projection` le dit, et la lecture reprojette.
  */
  gard: {
    urls: [
      "https://static.data.gouv.fr/resources/pdipr-chemin-de-petite-randonnee-pr/20251231-144128/pdipr-pr-cd30.geojson",
      "https://static.data.gouv.fr/resources/pdipr-chemin-de-grande-randonnee-de-pays-grp/20251231-135944/pdipr-grp-cd30.geojson",
      "https://static.data.gouv.fr/resources/plan-departemental-des-itineraires-de-promenades-et-de-randonnees-pdipr-chemin-de-grande-randonnee/20251231-143850/pdipr-gr-cd30.geojson",
    ],
    projection: "Lambert-93",
    source: "Département du Gard — PDIPR (PR, GR de Pays, GR), Licence Ouverte 2.0",
    nom: "Gard",
  },
  /*
    La Dordogne, le 21/12 : boucles et liaisons inscrites au PDIPR, deux
    GeoJSON en WGS84 publiés par le Conseil départemental sur data.gouv.fr,
    sur une même fiche en Licence Ouverte 2.0 (`lov2`, lue le 21/12). Le KML
    du même jeu, relu à part, rend les mêmes 2 080 lignes et 247 499 points
    pour les boucles.
  */
  dordogne: {
    urls: [
      "https://static.data.gouv.fr/resources/boucles-de-randonnee-inscrites-au-plan-departemental-des-itineraires-de-petite-randonnee-du-departement-de-la-dordogne/20220617-160319/boucles-pdipr-cd24.json",
      "https://static.data.gouv.fr/resources/boucles-de-randonnee-inscrites-au-plan-departemental-des-itineraires-de-petite-randonnee-du-departement-de-la-dordogne/20220617-161107/liaisons-pdipr-cd24.json",
    ],
    source: "Département de la Dordogne — PDIPR (boucles et liaisons), Licence Ouverte 2.0",
    nom: "Dordogne",
  },
  /*
    Les Côtes-d'Armor, le 22/12 : les itinéraires inscrits au PDIPR, publiés
    par le Département sur son portail data-fair, qui reprojette en WGS84 le
    Lambert-93 du fichier déposé — recoupé par un calcul IGN ALG0004 à part :
    les 567 itinéraires lisibles du CSV brut à moins d'1 mm. Licence : le
    portail dit « Licence Ouverte », la fiche data.gouv.fr du Département
    la 2.0 (lue le 21/12).
  */
  "cotes-d-armor": {
    url:
      "https://datarmor.cotesdarmor.fr/data-fair/api/v1/datasets/" +
      "itineraires-de-randonnee-inscrits-au-pdipr-du-departement-des-cotes-darmor/lines?format=geojson&size=10000",
    source: "Département des Côtes-d'Armor — PDIPR (itinéraires inscrits), Licence Ouverte 2.0",
    nom: "Côtes-d'Armor",
  },
  /*
    Le Finistère, le 25/12 : la couche WFS de GeoBretagne, demandée en
    **Lambert-93** — le serveur n'écrit que 4 décimales en WGS84 (jusqu'à
    6,6 m d'écart) —, reprojetée à la lecture comme le Gard. Licence Ouverte
    2.0 et mention « Source : Conseil départemental du Finistère - date »,
    lues sur la fiche de métadonnées.
  */
  finistere: {
    url:
      "https://geobretagne.fr/geoserver/cd29/wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature" +
      "&TYPENAMES=cd29:pdipr_29&OUTPUTFORMAT=application/json&SRSNAME=EPSG:2154",
    projection: "Lambert-93",
    source: "Source : Conseil départemental du Finistère - 02/02/2024 — PDIPR, Licence Ouverte 2.0",
    nom: "Finistère",
  },
  /*
    La Loire-Atlantique, le 27/12 : l'export GeoJSON du portail du
    Département (WGS84), Licence Ouverte 2.0 (`license_url` de la fiche,
    `lov2` sur data.gouv.fr).
  */
  "loire-atlantique": {
    url:
      "https://data.loire-atlantique.fr/api/explore/v2.1/catalog/datasets/" +
      "224400028_itineraires-de-promenade-et-de-randonnee-en-loire-atlantique-pdipr/exports/geojson",
    source: "Département de Loire-Atlantique — PDIPR, Licence Ouverte 2.0",
    nom: "Loire-Atlantique",
  },
  "charente": {
    url:
      "https://services8.arcgis.com/Mu477K6amNa9Pa6f/arcgis/rest/services/v_pipr_circuit/FeatureServer/3/query" +
      "?where=1%3D1&outFields=fid&outSR=4326&f=geojson&resultRecordCount=1000",
    source: "Département de la Charente - 22/12/2026 — boucles de randonnée, Licence Ouverte 2.0",
    nom: "Charente",
  },
  "herault": {
    url:
      "https://www.herault-data.fr/api/explore/v2.1/catalog/datasets/pdipr_circuits/exports/geojson",
    source: "Département de l'Hérault (Hérault Data) - 02/12/2026 — circuits PDIPR, Licence Ouverte 2.0",
    nom: "Hérault",
  },
  "indre-et-loire": {
    urls: Array.from(
      { length: 11 },
      (_, page) =>
        "https://services-eu1.arcgis.com/pN4r55LW9lt5IhRc/arcgis/rest/services/Les_chemins_inscrits_au_PDIPR_/FeatureServer/0/query" +
        "?where=1%3D1&outFields=declass,commentair&outSR=4326&orderByFields=FID&f=geojson" +
        `&resultRecordCount=2000&resultOffset=${page * 2000}`,
    ),
    source: "Département d'Indre-et-Loire - 04/05/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0",
    nom: "Indre-et-Loire",
  },
  "maine-et-loire": {
    url:
      "https://data.maine-et-loire.fr/api/explore/v2.1/catalog/datasets/" +
      "224900019_troncons-ditinerance-touristique-en-maine-et-loire/exports/geojson",
    source: "Département de Maine-et-Loire - 08/06/2023 — tronçons inscrits au PDIPR, Licence Ouverte 2.0",
    nom: "Maine-et-Loire",
  },
  /*
    Le Pas-de-Calais, le 26/12 : la copie publiée par Madada sur data.gouv.fr
    (`pdiprpasdecalais.zip`, shapefile Lambert-93, `fr-lo`), acceptée par
    Cédric le 08/12. Comme l'Allier : on ouvre le zip, le `.shp` se donne sur
    la ligne de commande.
  */
  "pas-de-calais": {
    shapefile: "Lambert-93",
    // Les tronçons que le Département signale dans ce champ ne sont pas
    // embarqués (#960, décision de Cédric).
    champ: "OBSERVATIO",
    source: "Département du Pas-de-Calais — PDIPR (copie Madada 2021, data.gouv.fr), Licence Ouverte 1.0",
    nom: "Pas-de-Calais",
  },
  "pyrenees-atlantiques": {
    url:
      "https://data64.opendatasoft.com/api/explore/v2.1/catalog/datasets/" +
      "sentiers-inscrits-au-plan-departemental-des-itineraires-de-promenade-et-de-rando/exports/geojson",
    source: "Département des Pyrénées-Atlantiques - 21/08/2020 — chemins inscrits au PDIPR, Licence Ouverte 2.0",
    nom: "Pyrénées-Atlantiques",
  },
  "loir-et-cher": {
    url:
      "https://data.opendatasoft.com/api/explore/v2.1/catalog/datasets/" +
      "pdipr@departement41-centrevaldeloire/exports/geojson",
    source: "Conseil départemental du Loir-et-Cher - 10/02/2023 — chemins du PDIPR, Licence Ouverte 2.0",
    nom: "Loir-et-Cher",
  },
  /*
    La Saône-et-Loire, le 30/12 : les circuits « Balades vertes » du
    Département, publiés sur IDéO BFC en Licence Ouverte 2.0 (fiche du portail
    lue le 30/12, `lov2` sur data.gouv.fr). La fiche de data.gouv.fr renvoie à
    une adresse morte ; le zip se télécharge depuis celle du crédit
    (`src/lib/attribution.ts`), s'ouvre, et le `.shp` se donne sur la ligne de
    commande. Le second jeu du Département, les 22 115 tronçons inscrits au
    PDIPR, n'est pas pris : il compte des routes départementales et 848
    chemins privés qui « peuvent » être inscrits, et ne dit rien du balisage.
  */
  "saone-et-loire": {
    shapefile: "Lambert-93",
    source: "Département de Saône-et-Loire - 06/01/2026 — circuits « Balades vertes », Licence Ouverte 2.0",
    nom: "Saône-et-Loire",
  },
  /*
    La Drôme, le 30/12 : le WFS du Département (`geoflux.ladrome.fr`), en
    WGS84, `lov2` sur sa fiche data.gouv.fr. Injoignable depuis le conteneur de
    la routine ; répond depuis un poste ordinaire.
  */
  drome: {
    url:
      "https://geoflux.ladrome.fr/geoserver/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature" +
      "&TYPENAMES=departement_26:v_pdipr&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326",
    source: "Département de la Drôme - 10/12/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0",
    nom: "Drôme",
  },
  /*
    Le Calvados, le 30/12 : le GeoJSON du Département, en WGS84, `lov2` sur sa
    fiche data.gouv.fr. Même remarque ; la racine de `data.calvados.fr` rend
    403, le fichier non.
  */
  calvados: {
    url: "https://data.calvados.fr/environnement/pdipr.geojson",
    source: "Département du Calvados - 30/12/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0",
    nom: "Calvados",
  },
};

/** Des lignes WGS84 en FeatureCollection, sans propriétés : ce qu'un shapefile ou un KML devient. */
function collectionDeLignes(lignes) {
  return {
    type: "FeatureCollection",
    features: lignes.map((coordinates) => ({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates },
    })),
  };
}

/**
 * La réponse d'une adresse PDIPR, lue selon son format : du GeoJSON par
 * défaut, du KML quand la source le dit. Partagée avec le contrôle des
 * sources publiques (`sources-reelles.mjs`), pour qu'il lise ce que la
 * préparation lit (CLAUDE.md §4ter).
 */
export async function lireReponse(zone, texte) {
  if (SOURCES_PDIPR[zone].format === "kml") {
    const { lignesDuKml } = await import("../src/core/kml.ts");
    return collectionDeLignes(lignesDuKml(texte));
  }
  const brut = JSON.parse(texte);
  if (SOURCES_PDIPR[zone].projection === "Lambert-93") {
    // La projection est déclarée à la main : si le producteur republie
    // autrement, on le dit plutôt que de reprojeter ce qui n'en a pas besoin.
    const crs = String(brut?.crs?.properties?.name ?? "");
    if (!/EPSG:{1,2}2154$/.test(crs)) {
      throw new Error(`${zone} : Lambert-93 attendu, le fichier déclare « ${crs || "aucun crs"} »`);
    }
    const { collectionLambert93VersWgs84 } = await import("../src/core/lambert93.ts");
    return collectionLambert93VersWgs84(brut);
  }
  return brut;
}

/**
 * Les adresses publiques d'une zone : une seule (`url`) le plus souvent,
 * plusieurs (`urls`) quand le Département publie son PDIPR en plusieurs jeux
 * (le Gard : PR, GR de Pays, GR). Aucune quand il faut un fichier reçu.
 */
export function adressesDe(zone) {
  const { url, urls } = SOURCES_PDIPR[zone];
  return urls ?? (url ? [url] : []);
}

/**
 * L'export brut d'une zone, en FeatureCollection WGS84 : téléchargé quand le
 * producteur publie une adresse, lu sur le disque sinon (`chemin`, le `.shp`
 * reçu). Une seule façon de l'obtenir pour les scripts qui le préparent et
 * qui le mesurent (CLAUDE.md §4).
 */
export async function exportBrut(zone, chemin) {
  const { shapefile } = SOURCES_PDIPR[zone];
  const adresses = adressesDe(zone);
  if (adresses.length > 0) {
    const { pageTronquee } = await import("../src/core/pdipr.ts");
    const features = [];
    let derniere = 0;
    for (const adresse of adresses) {
      const reponse = await fetch(adresse);
      if (!reponse.ok) throw new Error(`${adresse} → HTTP ${reponse.status}`);
      const page = (await lireReponse(zone, await reponse.text())).features;
      derniere = page.length;
      features.push(...page);
    }
    if (pageTronquee(adresses[adresses.length - 1], derniere)) {
      throw new Error(`${zone} : la dernière page est pleine (${String(derniere)}), ajouter une page`);
    }
    return { type: "FeatureCollection", features };
  }
  if (!chemin) {
    throw new Error(
      `${zone} n'a pas d'adresse publique : donner le .shp reçu (${shapefile}) en second argument`,
    );
  }
  const { readFileSync } = await import("node:fs");
  const { lignesDuShapefile } = await import("../src/core/shapefile.ts");
  const { lambert93VersWgs84 } = await import("../src/core/lambert93.ts");
  const octets = readFileSync(chemin);
  const tampon = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  // Quand un champ décide quoi embarquer (#960), la règle du jeu
  // (`retenir`, `core/pdipr.ts`) se joue ici : après, les attributs sont perdus.
  let garder;
  const { champ } = SOURCES_PDIPR[zone];
  if (champ) {
    const { colonneDuDbf } = await import("../src/core/dbf.ts");
    const { jeuPdiprPour } = await import("../src/core/pdipr.ts");
    const { retenir } = jeuPdiprPour(zone);
    const valeurs = colonneDuDbf(tampon(readFileSync(chemin.replace(/\.shp$/i, ".dbf"))), champ);
    garder = (i) => retenir({ [champ]: valeurs[i] });
  }
  const lignes = lignesDuShapefile(tampon(octets), garder);
  const collection = collectionDeLignes(
    lignes.map((ligne) => ligne.map(([x, y]) => lambert93VersWgs84(x, y))),
  );
  // La préparation rejoue `retenir` sur ces objets : ils portent ce qu'il lit.
  if (champ) collection.features.forEach((f) => (f.properties = { [champ]: "" }));
  return collection;
}

/** La zone demandée sur la ligne de commande, ou une erreur qui dit les connues. */
export function zoneDemandee(argument, defaut) {
  const zone = argument ?? defaut;
  if (!Object.hasOwn(SOURCES_PDIPR, zone)) {
    throw new Error(
      `zone inconnue : ${zone} (connues : ${Object.keys(SOURCES_PDIPR).join(", ")})`,
    );
  }
  return zone;
}
