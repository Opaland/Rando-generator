import { describe, expect, it } from 'vitest'
import type { ParcoursDeclare } from '../../src/core/declaratif.ts'
import type { Itinerary, Track } from '../../src/core/types.ts'
import type { SentiersDb } from '../../src/db/database.ts'
import { ecrireCeQuiManque, lireLaBase, rattraperLaBase } from '../../src/store/baseEtMemoire.ts'

/**
 * L'accord entre la base et la mémoire, à l'unité : ce qui se perd ici est une
 * sortie. Les parcours entiers sont dans `rattrapageAuDemarrage.test.ts`.
 */
const trace = (id: string) => ({ id }) as Track
const perso = (osmRelationId: number) => ({ osmRelationId }) as Itinerary
const coche = (itineraryId: number) => ({ itineraryId }) as ParcoursDeclare

const RIEN = {
  demonstration: false,
  tracks: [] as Track[],
  customItineraries: [] as Itinerary[],
  parcoursDeclares: [] as ParcoursDeclare[],
}

/** Une base qui note ce qu'elle reçoit. */
function base(surcharge: Partial<SentiersDb> = {}) {
  const recu: string[] = []
  const noter = (quoi: string) => {
    recu.push(quoi)
    return Promise.resolve()
  }
  const db = {
    saveTrack: (t: Track) => noter(`trace ${t.id}`),
    saveCustomItinerary: (i: Itinerary) => noter(`perso ${String(i.osmRelationId)}`),
    declarerParcours: (d: ParcoursDeclare) => noter(`coche ${String(d.itineraryId)}`),
    listTracks: () => Promise.resolve([trace('a')]),
    listCustomItineraries: () => Promise.resolve([perso(-1)]),
    listerParcoursDeclares: () => Promise.resolve([coche(7)]),
    ...surcharge,
  } as unknown as SentiersDb
  return { db, recu }
}

describe('ecrireCeQuiManque', () => {
  const memoire = {
    ...RIEN,
    tracks: [trace('a'), trace('b')],
    customItineraries: [perso(-1), perso(-2)],
    parcoursDeclares: [coche(7), coche(8)],
  }
  const enBase = {
    tracks: [trace('a')],
    customItineraries: [perso(-1)],
    parcoursDeclares: [coche(7)],
  }

  it('écrit ce que la base n’a pas, et rien d’autre, puis dit combien', async () => {
    const { db, recu } = base()
    const annoncees: string[] = []
    const n = await ecrireCeQuiManque(db, () => memoire, enBase, (id) => annoncees.push(id))
    expect(recu).toEqual(['trace b', 'perso -2', 'coche 8'])
    expect(n).toBe(3)
    expect(annoncees).toEqual(['b'])
  })

  it('n’écrit jamais les sorties fictives de la démonstration', async () => {
    const { db, recu } = base()
    await ecrireCeQuiManque(db, () => ({ ...memoire, demonstration: true }), enBase, () => undefined)
    expect(recu).toEqual(['perso -2', 'coche 8'])
  })

  it('ne ramène pas ce qu’on retire pendant l’écriture (#842)', async () => {
    let etat = { ...RIEN, tracks: [trace('b'), trace('c')] }
    const { db, recu } = base()
    await ecrireCeQuiManque(db, () => etat, RIEN, () => {
      etat = { ...etat, tracks: [] }
    })
    expect(recu).toEqual(['trace b'])
  })

  it('un refus de la base n’arrête pas la suite, et ne se compte pas', async () => {
    const annoncees: string[] = []
    const { db, recu } = base({ saveTrack: () => Promise.reject(new Error('quota')) })
    const n = await ecrireCeQuiManque(db, () => memoire, enBase, (id) => annoncees.push(id))
    expect(recu).toEqual(['perso -2', 'coche 8'])
    expect(n).toBe(2)
    expect(annoncees).toEqual([])
  })
})

describe('rattraperLaBase', () => {
  const memoire = { ...RIEN, tracks: [trace('a'), trace('b')], parcoursDeclares: [coche(7)] }

  it('compare à ce que la base porte vraiment', async () => {
    const { db, recu } = base()
    expect(await rattraperLaBase(db, () => memoire, () => undefined)).toBe(1)
    expect(recu).toEqual(['trace b'])
  })

  it('n’écrit rien sans base, ni quand elle ne se lit pas', async () => {
    expect(await rattraperLaBase(null, () => memoire, () => undefined)).toBe(0)
    const { db, recu } = base({ listTracks: () => Promise.reject(new Error('illisible')) })
    expect(await rattraperLaBase(db, () => memoire, () => undefined)).toBe(0)
    expect(recu).toEqual([])
  })
})

describe('lireLaBase', () => {
  const lisible = {
    getSetting: (cle: string) => Promise.resolve(`réglage ${cle}`),
    listerPoisEmportes: () => Promise.resolve([12]),
  } as unknown as Partial<SentiersDb>

  it('rend chaque réglage sous son nom', async () => {
    const lu = await lireLaBase(base(lisible).db)
    expect(lu).toEqual({
      tracks: [trace('a')],
      customItineraries: [perso(-1)],
      declares: [coche(7)],
      poisEmportes: [12],
      tolerance: 'réglage toleranceMeters',
      completion: 'réglage completionPct',
      lastZoneKey: 'réglage lastZoneKey',
      objectifs: 'réglage objectifs',
      mode: 'réglage modeAffichage',
      grosTexte: 'réglage grosTexte',
      guideFerme: 'réglage guideFerme',
      panneauReplie: 'réglage panneauReplie',
      annonceCalcul: 'réglage annonceCalculLue',
      avertissement: null,
    })
  })

  it('montre ce qui se lit quand une lecture échoue, et dit de recharger', async () => {
    const { db } = base({ ...lisible, listTracks: () => Promise.reject(new Error('illisible')) })
    const lu = await lireLaBase(db)
    expect(lu.tracks).toEqual([])
    expect(lu.customItineraries).toEqual([perso(-1)])
    expect(lu.avertissement).toMatch(/pas pu être lue.*rechargez la page/)
  })
})
