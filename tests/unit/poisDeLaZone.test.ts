import { describe, it, expect, vi } from 'vitest'
import {
  trancheZone,
  type DependancesZone,
} from '../../src/store/trancheZone.ts'

/*
  `fetchPois` part sur Overpass. Ici on ne veut pas de l'appel, on veut
  savoir **s'il a lieu** — et le compter.

  Le neutraliser n'est pas du décor : sans cela, le mutant que ce fichier
  vise déclencherait une vraie requête réseau, et le test échouerait pour
  une raison qu'on n'a pas voulue (§1bis).
*/
const appelsFetchPois = { n: 0 }
/** Une réponse retenue, pour ouvrir la fenêtre d'une course (#837). */
const reponseRetenue: { promesse: Promise<unknown[]> | null } = {
  promesse: null,
}
vi.mock('../../src/core/poi.ts', async () => {
  const vrai =
    await vi.importActual<typeof import('../../src/core/poi.ts')>(
      '../../src/core/poi.ts',
    )
  return {
    ...vrai,
    fetchPois: () => {
      appelsFetchPois.n += 1
      return reponseRetenue.promesse ?? Promise.resolve([])
    },
  }
})

/**
 * Les points d'intérêt d'une zone, et l'annulation d'un chargement.
 *
 * Deux actions de `trancheZone.ts` que la vague du 30/08 (#428) a montrées
 * **sans un seul mutant couvert** : `chargerPoisDeLaZone` (lignes 410-427) et
 * `cancelZoneLoad` (443-447). Elles passent par les tests de bout en bout,
 * que la mutation ne lance pas.
 */

interface Etat {
  itineraries: unknown[]
  poisZone?: unknown[]
  poisZoneLoading: boolean
  zoneLoading: boolean
  zoneLoadStage: string | null
  zoneLoadBytes: number
}

function tranche(depart: Partial<Etat> = {}) {
  let etat: Etat = {
    itineraries: [],
    poisZoneLoading: false,
    zoneLoading: false,
    zoneLoadStage: null,
    zoneLoadBytes: 0,
    ...depart,
  }
  const ecritures: Partial<Etat>[] = []
  const deps = {
    set: (partiel: Partial<Etat> | ((e: Etat) => Partial<Etat>)) => {
      const suite = typeof partiel === 'function' ? partiel(etat) : partiel
      ecritures.push(suite)
      etat = { ...etat, ...suite }
    },
    etat: () => etat,
    baseOuverte: () => Promise.resolve(null),
    persistLastZone: () => Promise.resolve(),
    recompute: () => Promise.resolve(),
    setItineraries: () => {},
    sortirDeLaDemonstration: () => Promise.resolve(),
  } as unknown as DependancesZone

  return { actions: trancheZone(deps), ecritures, lire: () => etat }
}

/** Un itinéraire minimal : de quoi que `itineraryCoords` rende des points. */
function itineraire() {
  return {
    osmRelationId: 1,
    name: 'GR 7',
    network: 'GR',
    ways: [
      {
        osmWayId: 10,
        coords: [
          [4.5, 45.4],
          [4.51, 45.41],
        ],
      },
    ],
  }
}

describe('charger les points d’intérêt de la zone', () => {
  it('ne repart pas quand une requête est déjà en vol', async () => {
    /*
      La garde est `poisZoneLoading || itineraries.length === 0`.

      En `&&`, elle ne rejette que si les **deux** sont vrais : une seconde
      demande partirait pendant que la première est en vol. Overpass nous
      répond 429 pour moins que ça — le dépôt a des issues entières là-dessus
      (#336, #406) — et la seconde réponse écraserait la première.
    */
    appelsFetchPois.n = 0
    const { actions, ecritures } = tranche({
      itineraries: [itineraire()],
      poisZoneLoading: true,
    })

    await actions.chargerPoisDeLaZone()

    expect(
      appelsFetchPois.n,
      'une requête était déjà en vol : en lancer une seconde, c’est doubler' +
        ' les appels à un service qui nous limite',
    ).toBe(0)
    expect(ecritures, 'la garde doit sortir avant toute écriture').toEqual([])
  })

  it('ne demande rien quand la zone n’a aucun itinéraire', async () => {
    // L'autre moitié de la même garde : sans elle, on interrogerait Overpass
    // avec une liste de coordonnées vide.
    appelsFetchPois.n = 0
    const { actions, ecritures } = tranche({ itineraries: [] })

    await actions.chargerPoisDeLaZone()

    expect(appelsFetchPois.n).toBe(0)
    expect(ecritures).toEqual([])
  })

  it('demande, et repose le drapeau quand c’est fini', async () => {
    /*
      Le pendant, sans lequel les deux tests précédents seraient contents
      d'un `chargerPoisDeLaZone` qui ne ferait **jamais** rien.
    */
    appelsFetchPois.n = 0
    const { actions, lire } = tranche({ itineraries: [itineraire()] })

    await actions.chargerPoisDeLaZone()

    expect(appelsFetchPois.n).toBe(1)
    expect(
      lire().poisZoneLoading,
      'le drapeau doit retomber : laissé à `true`, il interdirait toute' +
        ' demande ultérieure — la garde ci-dessus s’en chargerait',
    ).toBe(false)
  })
})

describe('annuler un chargement de zone', () => {
  it('rend la main tout de suite, et invalide ce qui est en vol', () => {
    /*
      `cancelZoneLoad` incrémente une séquence : la promesse en cours
      continue en arrière-plan — le cache en profitera si elle aboutit — mais
      ne touchera plus l'écran.

      On mesure ici la moitié observable : l'état de chargement retombe
      immédiatement. La seconde moitié — la séquence — est ce que le mutant
      `zoneLoadSequence` intact mais `set` retiré ferait tomber.
    */
    const { actions, lire } = tranche({
      zoneLoading: true,
      zoneLoadStage: 'itinéraires',
      zoneLoadBytes: 12_345,
    })

    actions.cancelZoneLoad()

    expect(lire().zoneLoading).toBe(false)
    expect(lire().zoneLoadStage).toBeNull()
    expect(
      lire().zoneLoadBytes,
      'le compteur d’octets doit repartir de zéro : laissé tel quel, le' +
        ' chargement suivant afficherait le poids du précédent',
    ).toBe(0)
  })
})

describe('une réponse arrivée après un changement de zone (#837)', () => {
  it('est jetée : elle ne peint pas les points de l’ancienne zone sur la nouvelle', async () => {
    let rendre: (pois: unknown[]) => void = () => {}
    reponseRetenue.promesse = new Promise((r) => {
      rendre = r
    })
    try {
      const { actions, lire } = tranche({ itineraries: [itineraire()] })
      const enVol = actions.chargerPoisDeLaZone()

      // L’utilisateur ouvre une autre zone, qui lance sa propre demande —
      // écrit à même l’état, comme le ferait `setItineraries` du magasin.
      lire().itineraries = [{ ...itineraire(), osmRelationId: 2 }]
      lire().poisZone = []
      lire().poisZoneLoading = true

      rendre([{ id: 1, kind: 'water', lon: 4.5, lat: 45.4 }])
      await enVol

      expect(lire().poisZone, 'les points de l’ancienne zone').toEqual([])
      expect(
        lire().poisZoneLoading,
        'le drapeau appartient à la demande de la nouvelle zone',
      ).toBe(true)
    } finally {
      reponseRetenue.promesse = null
    }
  })

  it('est gardée quand la zone n’a fait que s’agrandir (boucles locales fusionnées)', async () => {
    /*
      Trouvé par la relecture adverse du 15/12 : la première garde comparait
      l'identité du tableau, que `fusionnerItinerairesSupplementaires`
      remplace sans changer de zone. La réponse était jetée et le drapeau
      restait à `true` — bouton « chargement » pour toujours.
    */
    let rendre: (pois: unknown[]) => void = () => {}
    reponseRetenue.promesse = new Promise((r) => {
      rendre = r
    })
    try {
      const premier = itineraire()
      const { actions, lire } = tranche({ itineraries: [premier] })
      const enVol = actions.chargerPoisDeLaZone()

      lire().itineraries = [premier, { ...itineraire(), osmRelationId: 2 }]

      rendre([{ id: 1, kind: 'water', lon: 4.5, lat: 45.4 }])
      await enVol

      expect(lire().poisZone).toHaveLength(1)
      expect(lire().poisZoneLoading, 'le drapeau doit retomber').toBe(false)
    } finally {
      reponseRetenue.promesse = null
    }
  })

  it('est jetée quand la nouvelle zone contient tous les itinéraires de l’ancienne', async () => {
    /*
      Revue de passage du 16/12 : la garde par sur-ensemble laissait passer
      la réponse d'un seul GR (une référence cherchée) sur le département
      ouvert ensuite, qui le contient. Les points de ce seul couloir
      devenaient ceux de toute la zone.
    */
    let rendre: (pois: unknown[]) => void = () => {}
    reponseRetenue.promesse = new Promise((r) => {
      rendre = r
    })
    try {
      const gr = itineraire()
      const { actions, lire } = tranche({ itineraries: [gr], poisZone: [] })
      const enVol = actions.chargerPoisDeLaZone()

      // `setItineraries` d'une autre zone, qui contient le GR.
      lire().itineraries = [gr, { ...itineraire(), osmRelationId: 2 }]
      lire().poisZone = []
      lire().poisZoneLoading = true

      rendre([{ id: 1, kind: 'water', lon: 4.5, lat: 45.4 }])
      await enVol

      expect(lire().poisZone, 'les points du seul GR').toEqual([])
      expect(lire().poisZoneLoading).toBe(true)
    } finally {
      reponseRetenue.promesse = null
    }
  })
})
