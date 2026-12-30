import { describe, it, expect } from 'vitest'
import { parseReseauPdipr, jeuPdiprPour, pageTronquee } from '../../src/core/pdipr.ts'

/*
  Une emprise de test, et non celle de l'Isère : calculée au chargement du
  fichier, `jeuPdiprPour('isere')!` faisait planter la **collecte** dès
  qu'un mutant cassait `jeuPdiprPour` — et Stryker compte un fichier qui ne
  se charge pas comme un mutant survivant. Une assertion qui ne peut pas
  échouer pour la bonne raison n'en est pas une (§1bis).
*/
const EMPRISE = { ouest: 5, est: 6, sud: 45, nord: 46 }

/**
 * Le PDIPR de l'Isère comme réseau de fond (#87, décision de Cédric du
 * 18/10) : des tronçons sans nom ni ref, affichés tels quels, jamais
 * transformés en itinéraires.
 */
const ligne = (coords: unknown): unknown => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'LineString', coordinates: coords },
})

describe('parseReseauPdipr', () => {
  it('rend chaque tronçon exploitable comme une ligne, sans propriété', () => {
    const reseau = parseReseauPdipr(
      {
        type: 'FeatureCollection',
        features: [
          ligne([
            [5.7, 45.1],
            [5.71, 45.11],
          ]),
        ],
      },
      EMPRISE,
    )
    expect(reseau).toEqual({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [5.7, 45.1],
              [5.71, 45.11],
            ],
          },
        },
      ],
    })
  })

  it('éclate un MultiLineString en autant de lignes', () => {
    const reseau = parseReseauPdipr({
      features: [
        {
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              [
                [5.7, 45.1],
                [5.71, 45.11],
              ],
              [
                [5.8, 45.2],
                [5.81, 45.21],
              ],
            ],
          },
        },
      ],
    }, EMPRISE)
    expect(reseau.features).toHaveLength(2)
    expect(reseau.features[1]?.geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [5.8, 45.2],
        [5.81, 45.21],
      ],
    })
  })

  it('écarte une ligne d’un seul point, et une ligne non reprojetée', () => {
    // Un point seul n'a pas de tracé ; des coordonnées Lambert 93 (en mètres)
    // posées telles quelles tomberaient hors du globe, en silence.
    const reseau = parseReseauPdipr({
      features: [
        ligne([[5.7, 45.1]]),
        ligne([
          [915000, 6455000],
          [915100, 6455100],
        ]),
        ligne([
          [5.7, 45.1],
          [5.71, 45.11],
        ]),
      ],
    }, EMPRISE)
    expect(reseau.features).toHaveLength(1)
  })

  it('écarte des coordonnées écrites en chaînes, même dans l’emprise', () => {
    /*
      Trouvé par mutation le 18/10 : sans la vérification des coordonnées,
      `dansEmprise` laissait passer `'5.5' >= 5` — JavaScript compare une
      chaîne à un nombre en la convertissant — et la carte recevait des
      chaînes là où elle attend des nombres.
    */
    const reseau = parseReseauPdipr({
      features: [
        ligne([
          ['5.5', '45.5'],
          ['5.6', '45.6'],
        ]),
        // Un seul point en chaîne suffit : `some` à la place de `every`.
        ligne([
          ['5.5', '45.5'],
          [5.6, 45.6],
        ]),
        ligne([
          [5.5, 45.5],
          [5.6, 45.6],
        ]),
      ],
    }, EMPRISE)
    expect(reseau.features.map((f) => f.geometry.coordinates)).toEqual([
      [
        [5.5, 45.5],
        [5.6, 45.6],
      ],
    ])
  })

  it('écarte un tronçon reprojeté de travers, même en WGS84 valide', () => {
    // Le cas réel du 18/10 : tout Grenoble-Alpes Métropole tombait à
    // 9,9° O, 8,3° N — des coordonnées valides, au large de l'Afrique.
    const reseau = parseReseauPdipr({
      features: [
        ligne([
          [-9.89927, 8.28097],
          [-9.89926, 8.28098],
        ]),
        // Un seul point hors emprise suffit : la ligne entière est fausse.
        ligne([
          [5.7, 45.1],
          [-9.89927, 8.28097],
        ]),
        ligne([
          [5.7, 45.1],
          [5.71, 45.11],
        ]),
      ],
    }, EMPRISE)
    expect(reseau.features).toHaveLength(1)
  })

  it('écarte un tronçon qui sort par n’importe lequel des quatre côtés', () => {
    // Un seul côté vérifié laisserait passer les trois autres en silence.
    for (const dehors of [
      [4.99, 45.5], // ouest
      [6.01, 45.5], // est
      [5.5, 44.99], // sud
      [5.5, 46.01], // nord
    ]) {
      const reseau = parseReseauPdipr(
        { features: [ligne([[5.5, 45.5], dehors])] },
        EMPRISE,
      )
      expect(reseau.features, `point ${String(dehors)}`).toEqual([])
    }
  })

  it('garde un tronçon posé exactement sur le bord de l’emprise', () => {
    // Le bord appartient à l'emprise : un tronçon frontalier n'est pas
    // reprojeté de travers.
    const reseau = parseReseauPdipr(
      {
        features: [
          ligne([
            [5, 45],
            [6, 46],
          ]),
        ],
      },
      EMPRISE,
    )
    expect(reseau.features).toHaveLength(1)
  })

  it('ne lève pas sur un MultiLineString dont les coordonnées ne sont pas une liste', () => {
    expect(
      parseReseauPdipr(
        { features: [{ geometry: { type: 'MultiLineString', coordinates: 42 } }] },
        EMPRISE,
      ).features,
    ).toEqual([])
  })

  it('ne prend pas le contour d’un polygone pour un tronçon', () => {
    // Trouvé par mutation du 18/10 : sans le test du type, l'anneau d'un
    // Polygon — une liste de points, comme une ligne — passait pour un
    // sentier, et la carte aurait peint le pourtour d'une commune.
    const reseau = parseReseauPdipr(
      {
        features: [
          {
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [5.1, 45.1],
                  [5.2, 45.1],
                  [5.2, 45.2],
                  [5.1, 45.1],
                ],
              ],
            },
          },
        ],
      },
      EMPRISE,
    )
    expect(reseau.features).toEqual([])
  })

  /*
    Deux survivants équivalents de la vague du 18/10, écrits pour ne pas
    être rechassés (§6bis) :
    - `coords.every(isWgs84Coordinate)` remplacé par `false` ou `some` : un
      point non numérique ou hors du globe est de toute façon hors de toute
      emprise française, et `dansEmprise` l'écarte juste après. La garde
      reste pour le typage (elle étroit `coords` en `LonLat[]`) ;
    - le `[]` d'une géométrie ni LineString ni MultiLineString, remplacé par
      une liste non vide : ses éléments ne sont pas des listes de points, et
      `enLigne` les écarte un par un.
  */
  it('rend une collection vide plutôt que de lever sur une donnée illisible', () => {
    for (const illisible of [null, 42, 'texte', {}, { features: 'non' }]) {
      expect(parseReseauPdipr(illisible, EMPRISE)).toEqual({
        type: 'FeatureCollection',
        features: [],
      })
    }
    expect(
      parseReseauPdipr(
        { features: [null, { geometry: { type: 'Point' } }] },
        EMPRISE,
      ).features,
    ).toEqual([])
  })
})

describe('jeuPdiprPour', () => {
  it('désigne le jeu de l’Isère pour la zone Isère', () => {
    expect(jeuPdiprPour('isere')?.fichier).toBe('data/pdipr-isere.json')
  })

  /*
    L'Ain, le 21/10 (#574) : 483 boucles nommées, Licence Ouverte 2.0.
    Montrées en fond, pas comptées — la règle de l'Isère, en attendant que
    Cédric tranche le dédoublonnage avec OpenStreetMap (81 boucles déjà
    couvertes à ≥ 80 %, mesuré).
  */
  it('désigne le jeu de l’Ain pour la zone Ain', () => {
    expect(jeuPdiprPour('ain')?.fichier).toBe('data/pdipr-ain.json')
  })

  /*
    Le Rhône, le 09/11 : reçu du Département par courriel (datARA rendait
    403), Licence Ouverte 2.0 confirmée par Cédric. Sur la zone « Rhône +
    Métropole de Lyon » : 179 des 12 608 objets du shapefile seulement sont dans la
    Métropole, qui a déjà ses boucles.
  */
  it('désigne le jeu du Rhône pour la zone Rhône + Métropole', () => {
    expect(jeuPdiprPour('rhone')?.fichier).toBe('data/pdipr-rhone.json')
  })

  /*
    Le Puy-de-Dôme, le 10/11 : 442 itinéraires (boucles à la journée et
    itinérants), WFS du CRAIG, Licence Ouverte. Le jeu dépasse au sud
    l'emprise de la zone (45,155° N contre 45,287° N).
  */
  it('désigne le jeu du Puy-de-Dôme pour la zone Puy-de-Dôme', () => {
    expect(jeuPdiprPour('puy-de-dome')?.fichier).toBe('data/pdipr-puy-de-dome.json')
  })

  it('garde dans l’emprise du Puy-de-Dôme les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('puy-de-dome')
    expect(jeu).not.toBeNull()
    // Relevés le 10/11 sur le fichier embarqué : le plus au sud, au nord, à
    // l'ouest, à l'est — chacun sur sa propre ligne, pour qu'un seul écarté
    // se voie au compte.
    const extremes = [
      [2.92945, 45.15496],
      [3.15259, 46.23742],
      [2.41428, 45.81655],
      [3.99677, 45.45647],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [3.2, 45.8]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    #668, le 11/11 : le crédit d'un PDIPR est porté par son jeu, et non plus
    par une chaîne d'attribution fixe — une seule liste de zones (§4ter).
    Chaque jeu nomme son Département, et le Puy-de-Dôme sa mention
    obligatoire.
  */
  it.each([
    ['isere', "Département de l’Isère"],
    ['ain', "Département de l’Ain - 05/02/2026"],
    ['rhone', 'Département du Rhône'],
    ['puy-de-dome', 'Département du Puy-de-Dôme (CD63-2026) - 22/06/2026'],
  ])('crédite le Département avec le jeu de « %s »', (zone, qui) => {
    expect(jeuPdiprPour(zone)?.credit.qui).toBe(qui)
  })

  /*
    La Haute-Savoie, le 23/11 : le Conseil départemental publie lui-même
    son PDIPR 2023 sur data.gouv.fr, en Licence Ouverte 2.0 — remise dans
    la file par Cédric après la « condition non nommée » du 18/10, lue sur
    datARA. 14 515 tronçons (14 617 lignes), shapefile Lambert-93.
  */
  it('désigne le jeu de la Haute-Savoie pour la zone Haute-Savoie', () => {
    expect(jeuPdiprPour('haute-savoie')?.fichier).toBe('data/pdipr-haute-savoie.json')
    expect(jeuPdiprPour('haute-savoie')?.credit.qui).toBe('Département de la Haute-Savoie - 18/03/2024')
  })

  it('garde dans l’emprise de la Haute-Savoie les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('haute-savoie')
    expect(jeu).not.toBeNull()
    // Relevés le 23/11 sur le shapefile reprojeté, avant simplification
    // (le fichier embarqué arrondit le nord à 46,40798) : le plus au sud, au nord,
    // à l'ouest, à l'est — chacun sur sa ligne, pour qu'un seul écarté se
    // voie au compte.
    const extremes = [
      [6.27242, 45.67712],
      [6.71858, 46.408],
      [5.80568, 46.02225],
      [6.9865, 45.99692],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [6.4, 46.0]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    La Savoie, le 23/11 : le Département publie « PDIPR73 » sur data.gouv.fr
    en Licence Ouverte 1.0 (`fr-lo`), en KML seulement. 1 196 objets, dont
    65 sans géométrie, et 4 289 lignes.
  */
  it('désigne le jeu de la Savoie pour la zone Savoie', () => {
    expect(jeuPdiprPour('savoie')?.fichier).toBe('data/pdipr-savoie.json')
    expect(jeuPdiprPour('savoie')?.credit.qui).toBe('Département de la Savoie - 26/01/2022')
  })

  it('garde dans l’emprise de la Savoie les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('savoie')
    expect(jeu).not.toBeNull()
    // Relevés le 23/11 sur le KML, avant simplification : le plus au sud,
    // au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [6.47237, 45.05209],
      [5.82995, 45.93887],
      [5.62226, 45.6104],
      [7.14968, 45.40443],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [6.4, 45.5]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    L'Allier, le 02/12 : la copie 2020 du jeu du Département, obtenue par
    une demande CADA et publiée par Madada sur data.gouv.fr en Licence
    Ouverte 2.0 — retenue par Cédric le 02/12 (#683). Shapefile
    Lambert-93, 6 149 objets (6 280 lignes).
  */
  it('désigne le jeu de l’Allier pour la zone Allier', () => {
    expect(jeuPdiprPour('allier')?.fichier).toBe('data/pdipr-allier.json')
    expect(jeuPdiprPour('allier')?.credit.qui).toBe('Département de l’Allier (2020) - 26/03/2020')
  })

  it('garde dans l’emprise de l’Allier les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('allier')
    expect(jeu).not.toBeNull()
    // Relevés le 02/12 sur le shapefile reprojeté, avant simplification :
    // le plus au sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [3.68935, 45.93501],
      [2.96764, 46.80408],
      [2.27677, 46.42486],
      [3.99903, 46.3261],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [3.2, 46.4]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    La Haute-Garonne, le 07/12 : le PDIPR du Conseil départemental, publié
    sur son portail Opendatasoft en Licence Ouverte 2.0. 2 425 objets
    (2 478 lignes), en WGS84.
  */
  it('désigne le jeu de la Haute-Garonne pour la zone Haute-Garonne', () => {
    expect(jeuPdiprPour('haute-garonne')?.fichier).toBe('data/pdipr-haute-garonne.json')
    expect(jeuPdiprPour('haute-garonne')?.credit.qui).toBe('Département de la Haute-Garonne')
  })

  it('garde dans l’emprise de la Haute-Garonne les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('haute-garonne')
    expect(jeu).not.toBeNull()
    // Relevés le 07/12 sur l'export GeoJSON, avant simplification : le plus
    // au sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [0.64106, 42.69279],
      [1.50663, 43.88862],
      [0.49041, 42.74526],
      [2.05257, 43.42468],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [1.3, 43.3]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Le Gers, le 08/12 : les itinéraires inscrits au PDIPR, publiés par le
    Département sur son portail Opendatasoft en Licence Ouverte 2.0. 706
    objets, dont 4 sans géométrie (714 lignes), en WGS84.
  */
  it('désigne le jeu du Gers pour la zone Gers', () => {
    expect(jeuPdiprPour('gers')?.fichier).toBe('data/pdipr-gers.json')
    expect(jeuPdiprPour('gers')?.credit.qui).toBe('Département du Gers - 20/05/2026')
  })

  it('garde dans l’emprise du Gers les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('gers')
    expect(jeu).not.toBeNull()
    // Relevés le 08/12 sur l'export GeoJSON, avant simplification : le plus
    // au sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [0.1328, 43.49422],
      [0.60128, 44.07801],
      [-0.2456, 43.7037],
      [1.19078, 43.60424],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [0.6, 43.7]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Le Loiret, le 10/12 : les itinéraires de petite randonnée du PDIPR,
    publiés par le Département (data.gouv.fr, Licence Ouverte 2.0), en
    shapefile Lambert-93. 405 tracés pour 397 itinéraires codés (475 lignes).
  */
  it('désigne le jeu du Loiret pour la zone Loiret', () => {
    expect(jeuPdiprPour('loiret')?.fichier).toBe('data/pdipr-loiret.json')
    expect(jeuPdiprPour('loiret')?.credit.qui).toBe('Département du Loiret - 13/11/2024')
  })

  it('garde dans l’emprise du Loiret les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('loiret')
    expect(jeu).not.toBeNull()
    // Relevés le 10/12 sur le shapefile reprojeté, avant simplification : le
    // plus au sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [2.66302, 47.49088],
      [2.41852, 48.26359],
      [1.68821, 47.79616],
      [3.11171, 47.95978],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [2.4, 47.9]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Les Alpes-de-Haute-Provence, le 10/12 : une sélection de 88 parcours du
    PDIPR (2018), publiée par le Département (data.gouv.fr, Licence Ouverte
    2.0) et servie en WFS par datasud, en WGS84. 88 lignes.
  */
  it('désigne le jeu des Alpes-de-Haute-Provence pour leur zone', () => {
    expect(jeuPdiprPour('alpes-de-haute-provence')?.fichier).toBe(
      'data/pdipr-alpes-de-haute-provence.json',
    )
    expect(jeuPdiprPour('alpes-de-haute-provence')?.credit.qui).toBe(
      'Département des Alpes-de-Haute-Provence - 15/02/2021',
    )
  })

  it('garde dans l’emprise des Alpes-de-Haute-Provence les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('alpes-de-haute-provence')
    expect(jeu).not.toBeNull()
    // Relevés le 10/12 sur l'export WFS, avant simplification : le plus au
    // sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [6.03501, 43.69349],
      [6.8515, 44.59436],
      [5.58114, 43.92789],
      [6.93358, 44.4264],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [6.2, 44.1]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Le Doubs, le 11/12 : les sentiers inscrits au PDIPR, publiés par le
    Département sur son portail en ODbL — la seule licence de la file qui
    ne soit pas la Licence Ouverte. 1 721 lignes en cinq objets.
  */
  it('désigne le jeu du Doubs pour sa zone, en ODbL', () => {
    const jeu = jeuPdiprPour('doubs')
    expect(jeu?.fichier).toBe('data/pdipr-doubs.json')
    expect(jeu?.credit.qui).toBe('Département du Doubs - 14/06/2022')
    expect(jeu?.credit.licence).toBe('ODbL')
  })

  it('garde dans l’emprise du Doubs les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('doubs')
    expect(jeu).not.toBeNull()
    // Relevés le 11/12 sur l'export, avant simplification : le plus au sud,
    // au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [6.32738, 46.70983],
      [6.39042, 47.40932],
      [5.7135, 47.25498],
      [6.91367, 47.22518],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [6.3, 47.1]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    L'Eure-et-Loir, le 14/12 : le PDIPR du Département (chemins inscrits par
    les communes), Licence Ouverte 2.0, 2 301 tronçons.
  */
  it('désigne le jeu de l’Eure-et-Loir pour sa zone', () => {
    const jeu = jeuPdiprPour('eure-et-loir')
    expect(jeu?.fichier).toBe('data/pdipr-eure-et-loir.json')
    expect(jeu?.credit.qui).toBe('Département d’Eure-et-Loir - 01/12/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de l’Eure-et-Loir les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('eure-et-loir')
    expect(jeu).not.toBeNull()
    // Relevés le 14/12 sur l'export, avant simplification : le plus au sud,
    // au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [1.31522, 47.95842],
      [1.50485, 48.92711],
      [0.78993, 48.27188],
      [1.83866, 48.44747],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [1.4, 48.4]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Les Hauts-de-Seine, le 15/12 : le PDIPR du Département (2019), Licence
    Ouverte 1.0, 1 549 tronçons.
  */
  it('désigne le jeu des Hauts-de-Seine pour leur zone', () => {
    const jeu = jeuPdiprPour('hauts-de-seine')
    expect(jeu?.fichier).toBe('data/pdipr-hauts-de-seine.json')
    expect(jeu?.credit.qui).toBe('Département des Hauts-de-Seine - 09/12/2019')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 1.0')
  })

  it('garde dans l’emprise des Hauts-de-Seine les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('hauts-de-seine')
    expect(jeu).not.toBeNull()
    // Relevés le 15/12 sur l'export, avant simplification : le plus au sud,
    // au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [2.2754, 48.73956],
      [2.30641, 48.94916],
      [2.13688, 48.86769],
      [2.33629, 48.93481],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [2.25, 48.85]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Le Gard, le 16/12 : PR, GR de Pays et GR du Département (data.gouv.fr,
    Licence Ouverte 2.0), publiés en Lambert-93 et reprojetés. 953 lignes.
  */
  it('désigne le jeu du Gard pour sa zone', () => {
    const jeu = jeuPdiprPour('gard')
    expect(jeu?.fichier).toBe('data/pdipr-gard.json')
    expect(jeu?.credit.qui).toBe('Département du Gard - 31/12/2025')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise du Gard les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('gard')
    expect(jeu).not.toBeNull()
    // Relevés le 16/12 sur les trois jeux reprojetés, avant simplification :
    // le plus au sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [4.1402, 43.53741],
      [3.93433, 44.43766],
      [3.32432, 44.11316],
      [4.80686, 43.95115],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [4.0, 44.0]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    La Dordogne, le 21/12 : boucles et liaisons inscrites au PDIPR par le
    Conseil départemental (data.gouv.fr, Licence Ouverte 2.0). 2 959 lignes.
  */
  it('désigne le jeu de la Dordogne pour sa zone', () => {
    const jeu = jeuPdiprPour('dordogne')
    expect(jeu?.fichier).toBe('data/pdipr-dordogne.json')
    expect(jeu?.credit.qui).toBe('Département de la Dordogne - 17/06/2022')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de la Dordogne les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('dordogne')
    expect(jeu).not.toBeNull()
    // Relevés le 21/12 sur les deux jeux, avant simplification : le plus au
    // sud, au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [1.08609, 44.59008],
      [0.61605, 45.69613],
      [-0.00044, 44.86925],
      [1.44564, 45.01812],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [0.7, 45.1]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Les Côtes-d'Armor, le 22/12 : les itinéraires inscrits au PDIPR,
    publiés par le Département sur son portail (Licence Ouverte 2.0).
    572 itinéraires, 1 127 lignes.
  */
  it('désigne le jeu des Côtes-d’Armor pour leur zone', () => {
    const jeu = jeuPdiprPour('cotes-d-armor')
    expect(jeu?.fichier).toBe('data/pdipr-cotes-d-armor.json')
    expect(jeu?.credit.qui).toBe('Département des Côtes-d’Armor - 01/12/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise des Côtes-d’Armor les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('cotes-d-armor')
    expect(jeu).not.toBeNull()
    // Relevés le 22/12 sur l'export, avant simplification : le plus au sud,
    // au nord, à l'ouest, à l'est — chacun sur sa ligne.
    const extremes = [
      [-2.64585, 48.08352],
      [-3.08566, 48.86829],
      [-3.66493, 48.65134],
      [-1.92582, 48.36886],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [-2.8, 48.45]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /*
    Le Finistère, le 25/12 : PDIPR du Conseil départemental (GeoBretagne,
    Licence Ouverte 2.0, mention « Source : … - date » obligatoire).
  */
  it('désigne le jeu du Finistère pour sa zone, avec la mention demandée', () => {
    const jeu = jeuPdiprPour('finistere')
    expect(jeu?.fichier).toBe('data/pdipr-finistere.json')
    expect(jeu?.credit.devant).toBe('Source : ')
    expect(jeu?.credit.qui).toBe('Conseil départemental du Finistère - 02/02/2024')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise du Finistère les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('finistere')
    expect(jeu).not.toBeNull()
    const extremes = [
      [-3.5395, 47.7628],
      [-4.0059, 48.7502],
      [-4.966, 48.3985],
      [-3.3983, 47.9367],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [-4.0, 48.3]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* La Loire-Atlantique, le 27/12 : PDIPR du Département, Licence Ouverte 2.0. */
  it('désigne le jeu de Loire-Atlantique pour sa zone, avec son crédit', () => {
    const jeu = jeuPdiprPour('loire-atlantique')
    expect(jeu?.fichier).toBe('data/pdipr-loire-atlantique.json')
    expect(jeu?.credit.qui).toBe('Département de Loire-Atlantique')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de Loire-Atlantique les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('loire-atlantique')
    expect(jeu).not.toBeNull()
    const extremes = [[-2.5588, 47.3744], [-0.9301, 47.3996], [-1.7683, 46.9218], [-1.4464, 47.8035]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [-1.6, 47.3]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* Charente, le 28/12 : circuits validés par le Département, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone charente avec son crédit', () => {
    const jeu = jeuPdiprPour('charente')
    expect(jeu?.fichier).toBe('data/pdipr-charente.json')
    expect(jeu?.credit.qui).toBe('Département de la Charente - 22/12/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de charente les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('charente')
    expect(jeu).not.toBeNull()
    const extremes = [[-0.4209, 45.7111], [0.8908, 45.9333], [0.1111, 45.2176], [0.5418, 46.0776]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [0.15, 45.65]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* Hérault, le 28/12 : circuits publiés par le Département, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone herault avec son crédit', () => {
    const jeu = jeuPdiprPour('herault')
    expect(jeu?.fichier).toBe('data/pdipr-herault.json')
    expect(jeu?.credit.qui).toBe("Département de l’Hérault (Hérault Data) - 02/12/2026")
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de herault les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('herault')
    expect(jeu).not.toBeNull()
    const extremes = [[2.526, 43.3275], [4.1818, 43.7212], [3.2337, 43.2201], [3.7499, 43.9248]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [3.4, 43.6]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it('écarte de l’Hérault l’escalade et la via ferrata, pas les chemins', () => {
    const retenir = jeuPdiprPour('herault')?.retenir
    expect(retenir?.({ categorie: 'Itinéraire', discipline: 'Randonnée pédestre' })).toBe(true)
    expect(retenir?.({ categorie: 'Itinéraire', discipline: 'VTT' })).toBe(true)
    expect(retenir?.({ categorie: 'Itinéraire', discipline: 'Escalade' })).toBe(false)
    expect(retenir?.({ categorie: 'Itinéraire', discipline: 'Via-Ferrata' })).toBe(false)
    expect(retenir?.({ categorie: 'Site', discipline: 'Escalade' })).toBe(false)
  })

  /* Indre-et-Loire, le 28/12 : chemins inscrits au PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone indre-et-loire avec son crédit', () => {
    const jeu = jeuPdiprPour('indre-et-loire')
    expect(jeu?.fichier).toBe('data/pdipr-indre-et-loire.json')
    expect(jeu?.credit.qui).toBe('Département d’Indre-et-Loire - 04/05/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de indre-et-loire les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('indre-et-loire')
    expect(jeu).not.toBeNull()
    const extremes = [[0.0579, 47.2037], [1.3575, 47.1123], [0.9656, 46.7459], [0.6726, 47.6958]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [0.7, 47.25]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it('écarte d’Indre-et-Loire les chemins désinscrits ou annoncés aliénés', () => {
    const retenir = jeuPdiprPour('indre-et-loire')?.retenir
    expect(retenir?.({ declass: ' ', commentair: ' ' })).toBe(true)
    expect(retenir?.({ declass: 'Non', commentair: 'Commune de La Ferriere' })).toBe(true)
    expect(retenir?.({ declass: 'Oui', commentair: ' ' })).toBe(false)
    expect(retenir?.({ declass: ' ', commentair: 'Suite courrier du 4 avril 2024' })).toBe(false)
  })

  /* Maine-et-Loire, le 28/12 : tronçons inscrits au PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone maine-et-loire avec son crédit', () => {
    const jeu = jeuPdiprPour('maine-et-loire')
    expect(jeu?.fichier).toBe('data/pdipr-maine-et-loire.json')
    expect(jeu?.credit.qui).toBe('Département de Maine-et-Loire - 08/06/2023')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de maine-et-loire les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('maine-et-loire')
    expect(jeu).not.toBeNull()
    const extremes = [[-1.3396, 47.3038], [0.2166, 47.4596], [-0.7821, 47.0012], [-1.2034, 47.7952]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [-0.5, 47.4]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it('écarte du Maine-et-Loire les tronçons non inscrits au plan', () => {
    const retenir = jeuPdiprPour('maine-et-loire')?.retenir
    expect(retenir?.({ tpdipr_pdipr: 'Oui' })).toBe(true)
    expect(retenir?.({ tpdipr_pdipr: 'Non' })).toBe(false)
  })

  it('dit tronquée une dernière page revenue pleine, pas une page entamée', () => {
    const page = 'https://exemple.test/query?resultRecordCount=2000&resultOffset=20000'
    expect(pageTronquee(page, 2000)).toBe(true)
    expect(pageTronquee(page, 983)).toBe(false)
    expect(pageTronquee('https://exemple.test/export/geojson', 100000)).toBe(false)
  })

  /*
    Le Pas-de-Calais, le 26/12 : copie 2021 du jeu du Département publiée par
    Madada (data.gouv.fr, Licence Ouverte 1.0), acceptée par Cédric le 08/12.
  */
  it('désigne le jeu du Pas-de-Calais pour sa zone', () => {
    const jeu = jeuPdiprPour('pas-de-calais')
    expect(jeu?.fichier).toBe('data/pdipr-pas-de-calais.json')
    expect(jeu?.credit.qui).toBe('Département du Pas-de-Calais (copie 2021) - 18/10/2021')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 1.0')
  })

  it('garde dans l’emprise du Pas-de-Calais les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('pas-de-calais')
    expect(jeu).not.toBeNull()
    const extremes = [
      [2.9253, 50.04419],
      [1.85073, 50.95423],
      [1.56268, 50.69823],
      [3.14052, 50.26074],
    ]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p, [2.3, 50.5]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* Pyrénées-Atlantiques, le 29/12 : tronçons inscrits au PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone pyrenees-atlantiques avec son crédit', () => {
    const jeu = jeuPdiprPour('pyrenees-atlantiques')
    expect(jeu?.fichier).toBe('data/pdipr-pyrenees-atlantiques.json')
    expect(jeu?.credit.qui).toBe('Département des Pyrénées-Atlantiques - 21/08/2020')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de pyrenees-atlantiques les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('pyrenees-atlantiques')
    expect(jeu).not.toBeNull()
    const extremes = [[-1.7458, 43.3663], [-0.0244, 43.2634], [-0.5876, 42.9419], [-0.1293, 43.5753]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [-0.8, 43.3]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it.each([
    ['Ancien tracé du GR 127', false],
    ['GR L. Anvien tracé du PR', false],
    ['Délibération défavorable', false],
    ["Actualisation de l'itinéraire. Tronçon à créer", false],
    ['Autorisation de passage annulée', false],
    ['Autorisation de passage refusée', false],
    ['Chemin supprimé (CM 22/10/2008)', false],
    ["Actualisation de l'itinéraire", true],
    ['Ex GR 120', true],
    ['', true],
  ])('au Pas-de-Calais, « %s » est embarqué : %s (#960)', (observation, garde) => {
    expect(jeuPdiprPour('pas-de-calais')?.retenir?.({ OBSERVATIO: observation })).toBe(garde)
  })

  it('écarte des Pyrénées-Atlantiques les tronçons fermés, en projet ou à ouvrir', () => {
    const retenir = jeuPdiprPour('pyrenees-atlantiques')?.retenir
    expect(retenir?.({ id_etat: 'ouvert aménagé' })).toBe(true)
    expect(retenir?.({ id_etat: null })).toBe(true)
    expect(retenir?.({ id_etat: 'fermé' })).toBe(false)
    expect(retenir?.({ id_etat: 'projet' })).toBe(false)
    expect(retenir?.({ id_etat: 'à ouvrir' })).toBe(false)
  })

  /* Loir-et-Cher, le 29/12 : tronçons du PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone loir-et-cher avec son crédit', () => {
    const jeu = jeuPdiprPour('loir-et-cher')
    expect(jeu?.fichier).toBe('data/pdipr-loir-et-cher.json')
    expect(jeu?.credit.qui).toBe('Conseil départemental du Loir-et-Cher - 10/02/2023')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de loir-et-cher les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('loir-et-cher')
    expect(jeu).not.toBeNull()
    const extremes = [[0.5814, 47.713], [2.2413, 47.6229], [1.3454, 47.1947], [1.0302, 48.133]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [1.35, 47.6]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it('écarte du Loir-et-Cher les tronçons devenus privés, disparus, interrompus ou pas encore inscrits (#960)', () => {
    const retenir = jeuPdiprPour('loir-et-cher')?.retenir
    for (const observatio of [
      'Devenu AL427 (privé)',
      'Chemin disparu',
      'Chemin intérrompu par A85, à supprimer du PDIPR',
      'ZE81 non inscrite au PDIPR (AF)',
      'à faire adopter par le département',
      'à revoir (échangeur A71 et A85)',
    ]) {
      expect(retenir?.({ observatio }), observatio).toBe(false)
    }
    expect(retenir?.({ inscrit: 'N' })).toBe(false)
    for (const observatio of [null, 'Devenu CR 13', 'Parcellaire à revoir', 'Limite de commune']) {
      expect(retenir?.({ observatio }), String(observatio)).toBe(true)
    }
  })

  /* La Saône-et-Loire, le 30/12 : les circuits « Balades vertes », Licence Ouverte 2.0. */
  it('désigne le jeu de la zone saone-et-loire avec son crédit', () => {
    const jeu = jeuPdiprPour('saone-et-loire')
    expect(jeu?.fichier).toBe('data/pdipr-saone-et-loire.json')
    expect(jeu?.credit.qui).toBe('Département de Saône-et-Loire - 06/01/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de saone-et-loire les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('saone-et-loire')
    expect(jeu).not.toBeNull()
    const extremes = [[3.6862, 46.7242], [5.0362, 46.63], [4.3333, 46.209], [4.4458, 46.943]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [4.5, 46.6]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* La Drôme, le 30/12 : les chemins inscrits au PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone drome avec son crédit', () => {
    const jeu = jeuPdiprPour('drome')
    expect(jeu?.fichier).toBe('data/pdipr-drome.json')
    expect(jeu?.credit.qui).toBe('Département de la Drôme - 10/12/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de drome les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('drome')
    expect(jeu).not.toBeNull()
    const extremes = [[4.6964, 44.4233], [5.6816, 44.2692], [5.6412, 44.1627], [5.0154, 45.3081]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [5.1, 44.7]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  /* Le Calvados, le 30/12 : les chemins inscrits au PDIPR, Licence Ouverte 2.0. */
  it('désigne le jeu de la zone calvados avec son crédit', () => {
    const jeu = jeuPdiprPour('calvados')
    expect(jeu?.fichier).toBe('data/pdipr-calvados.json')
    expect(jeu?.credit.qui).toBe('Département du Calvados - 30/12/2026')
    expect(jeu?.credit.licence).toBe('Licence Ouverte 2.0')
  })

  it('garde dans l’emprise de calvados les quatre points extrêmes du jeu', () => {
    const jeu = jeuPdiprPour('calvados')
    expect(jeu).not.toBeNull()
    const extremes = [[-1.1419, 48.8247], [0.4458, 49.015], [-0.8316, 48.7571], [0.222, 49.4234]]
    const reseau = parseReseauPdipr(
      { features: extremes.map((p) => ligne([p as [number, number], [-0.3, 49.1]])) },
      jeu!.emprise,
    )
    expect(reseau.features).toHaveLength(4)
  })

  it.each([
    ['a supprimer DE LA FONTAINE AUX GUILLOTS', false],
    ['DIT DU PLAT DOUET A LA FONTAINE DE CRESSEVEUILLE (a désincrire)', false],
    ['DIT DE LA HAIE DE BAYEUX (IMPRATICABLE)', false],
    ['LA COUTURE (n\'existe pas au cadastre)', true],
    ['CHEMIN DES SENTES a revoir c\'est une parcelle', true],
    ['DIT DU MOULIN', true],
    [null, true],
  ])('Calvados : « %s » est embarqué : %s', (texte, garde) => {
    expect(jeuPdiprPour('calvados')?.retenir?.({ pdipr_tex: texte })).toBe(garde)
  })

  it('ne désigne rien pour une zone qu’aucun PDIPR ne couvre', () => {
    expect(jeuPdiprPour('loire')).toBeNull()
    expect(jeuPdiprPour(null)).toBeNull()
    // Une clé héritée d'Object.prototype n'est pas une zone.
    expect(jeuPdiprPour('toString')).toBeNull()
  })

  /*
    Survivants équivalents de la vague du 18/10 (§6bis) :
    - `zoneKey === null ||` retiré de `jeuPdiprPour` : `Object.hasOwn`
      convertit `null` en « null », clé absente — la même réponse ;
    - `: []` remplacé par une liste non vide dans `parseReseauPdipr` : ce qui
      n'est ni LineString ni MultiLineString donne alors une ligne qui n'est
      pas un tableau, que `enLigne` écarte — la même réponse.
  */
})

describe('le jeu de l’Ain', () => {
  const ain = jeuPdiprPour('ain')
  const boucle = (diffusion: unknown, lon = 5.8) => ({
    type: 'Feature',
    properties: { g_nom_iti: 'Circuit des Sarrasins', g_diffusion: diffusion },
    geometry: {
      type: 'LineString',
      coordinates: [
        [lon, 45.866],
        [lon + 0.001, 45.867],
      ],
    },
  })

  it('ne retient que les boucles que le Département dit diffusables', () => {
    if (!ain?.retenir) throw new Error('jeu de l’Ain sans règle de diffusion')
    const lu = parseReseauPdipr(
      { features: [boucle('OUI'), boucle('NON'), boucle(null), boucle(undefined)] },
      ain.emprise,
      ain.retenir,
    )
    expect(lu.features).toHaveLength(1)
  })

  it('lit sans règle un fichier préparé, qui ne porte plus de propriétés', () => {
    if (!ain) throw new Error('pas de jeu de l’Ain')
    const prepare = {
      features: [{ type: 'Feature', properties: {}, geometry: boucle('OUI').geometry }],
    }
    expect(parseReseauPdipr(prepare, ain.emprise).features).toHaveLength(1)
  })

  it('écarte ce qui sort du département', () => {
    if (!ain?.retenir) throw new Error('jeu de l’Ain sans règle de diffusion')
    // 4,5° E : dans le Rhône, à l'ouest de la Saône.
    const lu = parseReseauPdipr({ features: [boucle('OUI', 4.5)] }, ain.emprise, ain.retenir)
    expect(lu.features).toEqual([])
  })
})
