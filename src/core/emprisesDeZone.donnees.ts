// Fichier généré par scripts/emprises-de-zone.mjs le 2026-12-30 — ne pas
// éditer à la main. Boîtes englobantes des limites OSM de chaque zone
// prédéfinie — hors celles que le script laisse sans emprise, et dit pourquoi —
// en [ouest, sud, est, nord], arrondies à 1e-4 degré (~10 m).
// © les contributeurs d'OpenStreetMap, ODbL.

import type { Emprise } from './emprisesDeZone.ts'

export const EMPRISES_DE_ZONE: Readonly<Record<string, Emprise>> = {
  // relations 4850451, 4850450
  'rhone': [4.2436, 45.454, 5.1603, 46.3065],
  // relation 7420
  'loire': [3.6884, 45.2311, 4.7608, 46.2765],
  // relation 5536999
  'pilat': [4.3317, 45.2311, 4.873, 45.5778],
  // relations 4850451, 4850450, 7420, 5536999
  'trois': [3.6884, 45.2311, 5.1603, 46.3065],
  // relation 7387
  'ain': [4.7279, 45.6109, 6.1701, 46.5199],
  // relation 1450201
  'allier': [2.2768, 45.9307, 4.0056, 46.8042],
  // relation 7430
  'ardeche': [3.8611, 44.2643, 4.8862, 45.3662],
  // relation 7381
  'cantal': [2.0629, 44.6159, 3.3713, 45.4836],
  // relation 7434
  'drome': [4.6469, 44.1152, 5.8303, 45.344],
  // relation 7437
  'isere': [4.7416, 44.6959, 6.3591, 45.8836],
  // relation 7452
  'haute-loire': [3.0821, 44.7438, 4.4905, 45.4276],
  // relation 7406
  'puy-de-dome': [2.388, 45.2871, 3.9856, 46.2563],
  // relation 7425
  'savoie': [5.6218, 45.0516, 7.1859, 45.9383],
  // relation 7407
  'haute-savoie': [5.8051, 45.6817, 7.0445, 46.4564],
  // relation 7384
  'vosges': [5.3936, 47.8137, 7.1984, 48.5137],
  // relation 7403
  'haut-rhin': [6.8413, 47.4203, 7.622, 48.3113],
  // relation 7415
  'bas-rhin': [6.9406, 48.1203, 8.2326, 49.0778],
  // relation 51854
  'moselle': [5.8918, 48.5266, 7.6388, 49.5149],
  // relation 7423
  'haute-saone': [5.367, 47.2526, 6.8255, 48.0241],
  // relation 51856
  'meurthe-et-moselle': [5.4261, 48.3489, 7.1232, 49.5633],
  // relation 7413
  'haute-garonne': [0.4419, 42.6892, 2.0483, 43.9216],
  // relation 7422
  'gers': [-0.2824, 43.3108, 1.2033, 44.08],
  // relation 7461
  'gard': [3.2619, 43.4602, 4.8455, 44.4597],
  // relation 7429
  'herault': [2.5396, 43.2102, 4.1946, 43.9728],
  // relation 7440
  'loiret': [1.5122, 47.4831, 3.1286, 48.345],
  // relation 7374
  'eure-et-loir': [0.7557, 47.954, 1.9945, 48.941],
  // relation 7408
  'indre-et-loire': [0.0528, 46.7367, 1.3659, 47.7098],
  // relation 7399
  'loir-et-cher': [0.5806, 47.1862, 2.248, 48.1334],
  // relation 7380
  'alpes-de-haute-provence': [5.4964, 43.6682, 6.9691, 44.6599],
  // relation 7462
  'doubs': [5.6988, 46.554, 7.0624, 47.58],
  // relation 7397
  'saone-et-loire': [3.6223, 46.156, 5.4654, 47.1554],
  // relation 7449
  'hauts-de-seine': [2.1457, 48.7293, 2.337, 48.9511],
  // relation 7375
  'dordogne': [-0.0419, 44.571, 1.4481, 45.7148],
  // relation 7428
  'charente': [-0.4631, 45.1925, 0.947, 46.1409],
  // relation 7450
  'pyrenees-atlantiques': [-1.791, 42.7775, 0.0303, 43.5968],
  // relation 7398
  'cotes-d-armor': [-3.6659, 48.0324, -1.9091, 49.1133],
  // relation 102430
  'finistere': [-5.144, 47.7013, -3.3867, 48.7572],
  // relation 7453
  'calvados': [-1.1598, 48.7517, 0.4466, 49.4299],
  // relation 7394
  'pas-de-calais': [1.5556, 50.0199, 3.1882, 51.0088],
  // relation 7432
  'loire-atlantique': [-2.6282, 46.8603, -0.9467, 47.8359],
  // relation 7409
  'maine-et-loire': [-1.3542, 46.9689, 0.2344, 47.8097],
  // relation 76910
  'corse': [8.5347, 41.3332, 9.56, 43.0277],
  // relation 2562137
  'guadeloupe': [-61.8098, 15.832, -61.0013, 16.5145],
  // relation 2473088
  'martinique': [-61.229, 14.3887, -60.8097, 14.8787],
  // relation 2470060
  'la-reunion': [55.2164, -21.3897, 55.8367, -20.8717],
  // relation 1363069
  'mayotte': [45.0182, -13.021, 45.3, -12.6365],
}
