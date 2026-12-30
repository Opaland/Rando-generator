import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { candidatsDesItineraires, REGISTRE } from '../../scripts/claude-nuit/registre.ts'
import { ecrireLExtrait } from '../../src/core/extraitDeZone.ts'
import {
  candidatsDItineraires,
  faitsDItineraire,
  texteDItineraireAAfficher,
} from '../../src/core/faitsDItineraire.ts'
import type { Itinerary, LonLat, TrailWay } from '../../src/core/types.ts'

/** La présentation d'un GR ou d'un GR de Pays, écrite la nuit (#795). */
let suivant = 1
/** Un chemin plein nord : 0,01° ≈ 1,11 km. */
const chemin = (osmWayId: number, lon: number, lat: number, pas: number, highway?: string): TrailWay => ({
  osmWayId,
  coords: [[lon, lat], [lon, lat + pas]] as LonLat[],
  ...(highway ? { tags: { highway } } : {}),
})
const itin = (champs: Partial<Itinerary>): Itinerary => ({
  osmRelationId: suivant++,
  ref: null,
  name: null,
  network: 'GR',
  ways: [],
  totalMeters: 11_119,
  fetchedAt: '2026-12-27T00:00:00Z',
  ...champs,
})

const SENTIER = chemin(1, 4, 45, 0.06, 'path')
const PISTE = chemin(2, 4, 45.06, 0.03, 'track')
const ROUTE = chemin(3, 4, 45.09, 0.01, 'residential')
const GR7 = itin({
  ref: 'GR 7',
  name: 'Traversée du Pilat',
  ways: [SENTIER, PISTE, ROUTE],
  extremites: { depart: 'Condrieu', arrivee: 'Burdignes' },
  partieDe: [{ osmRelationId: 99, ref: 'GR 7', name: 'GR 7 entier', rang: 2 }],
})
const ZONE = [
  GR7,
  // Le même numéro, écrit autrement : une autre partie de lui-même.
  itin({ ref: 'GR7', ways: [PISTE] }),
  // Un GR de Pays en deux relations, sur le sentier puis la piste.
  itin({ name: 'Tour du Pilat', network: 'GRP', ways: [SENTIER] }),
  itin({ name: 'Tour du Pilat', network: 'GRP', ways: [SENTIER, PISTE] }),
  // Un nœud en commun, aucun chemin.
  itin({ ref: 'GR42', ways: [chemin(10, 4, 45.1, 0.02)] }),
  // Un PR qui suit tout, et un GR qui ne touche rien : ni l'un ni l'autre ne se cite.
  itin({ ref: 'PR 3', network: 'PR', ways: [SENTIER] }),
  itin({ ref: 'GR 9', ways: [chemin(11, 5, 45, 0.02)] }),
]

describe('faitsDItineraire', () => {
  it('dit d’où à où, sur quelles voies, avec qui, et qui il croise', () => {
    expect(faitsDItineraire(GR7, ZONE)).toEqual({
      ref: 'GR 7',
      nom: 'Traversée du Pilat',
      km: 11.1,
      depart: 'Condrieu',
      arrivee: 'Burdignes',
      tronconDe: ['GR 7 entier'],
      voiesPourcent: { sentiersEtCheminsPietons: 60, pistesAgricolesOuForestieres: 30, routesEtRues: 10 },
      suitAussi: [{ itineraire: 'Tour du Pilat', km: 10 }],
      croise: ['GR 42'],
    })
  })

  it('range une voie sans étiquette à part, sans la donner pour un sentier', () => {
    const muet = itin({ ref: 'GR 1', ways: [chemin(20, 6, 45, 0.1)] })
    expect(faitsDItineraire(muet, [muet])?.voiesPourcent).toEqual({ autresOuInconnues: 100 })
  })

  it('ne dit pas qu’on suit un itinéraire partagé sur moins d’un kilomètre', () => {
    const court = chemin(30, 4, 45.1, 0.005)
    const a = itin({ ref: 'GR 1', ways: [SENTIER, court] })
    const b = itin({ ref: 'GR 2', ways: [court] })
    expect(faitsDItineraire(a, [a, b])).toMatchObject({ suitAussi: [], croise: ['GR 2'] })
  })

  it('ne redit ni un GR suivi parmi les croisés, ni son propre nom, ni une part nulle', () => {
    const miette = chemin(40, 4, 45.1, 0.0001, 'steps')
    const route = chemin(41, 4, 45.2, 0.1, 'residential')
    const a = itin({
      ref: 'GR 1',
      name: 'Grand tour',
      ways: [route, miette],
      partieDe: [{ osmRelationId: 98, ref: 'GR 1', name: 'Grand tour', rang: 1 }],
    })
    const b = itin({ ref: 'GR 2', ways: [route] })
    expect(faitsDItineraire(a, [a, b])).toMatchObject({
      voiesPourcent: { routesEtRues: 100 },
      tronconDe: [],
      suitAussi: [{ itineraire: 'GR 2' }],
      croise: [],
    })
    expect(faitsDItineraire(a, [a, b])?.voiesPourcent).toEqual({ routesEtRues: 100 })
  })

  it('ne présente ni un PR, ni un réseau, ni un tronçon court ou sans nom', () => {
    const ways = [SENTIER]
    for (const champs of [
      { ref: 'PR 1', network: 'PR' as const },
      { ref: 'GR 1', forme: 'reseau' as const },
      { ref: 'GR 1', totalMeters: 4_999 },
      {},
    ]) {
      const i = itin({ ways, ...champs })
      expect(faitsDItineraire(i, [i])).toBeNull()
    }
  })
})

describe('candidatsDItineraires', () => {
  it('écrit chacun une fois, les GR d’abord, puis les plus longs', () => {
    const grp = itin({ name: 'Grand tour', network: 'GRP', ways: [SENTIER], totalMeters: 90_000 })
    const long = itin({ ref: 'GR 5', ways: [SENTIER], totalMeters: 50_000 })
    const cles = candidatsDItineraires([[grp, GR7], [GR7, long]]).map((c) => c.cle)
    expect(cles).toEqual([long, GR7, grp].map((i) => String(i.osmRelationId)))
  })
})

describe('texteDItineraireAAfficher', () => {
  const cle = String(GR7.osmRelationId)
  const [candidat] = candidatsDItineraires([[...ZONE]]).filter((c) => c.cle === cle)
  const entree = { ...candidat, texte: 'Le GR 7 va de Condrieu à Burdignes, à 60 % sur des sentiers.' }

  it('rend le texte et ses sources quand rien n’a bougé', () => {
    expect(texteDItineraireAAfficher({ [cle]: entree }, GR7, ZONE)).toEqual({
      texte: entree.texte,
      sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
    })
  })

  it('se tait dès qu’un voisin a disparu, même si les nombres sont encore justes', () => {
    const sansGr42 = ZONE.filter((i) => i.ref !== 'GR42')
    expect(texteDItineraireAAfficher({ [cle]: entree }, GR7, sansGr42)).toBeNull()
  })

  it('se tait sur un nombre inventé, un autre itinéraire, un fichier illisible', () => {
    const faux = { ...entree, texte: 'Il monte à 1 432 m.' }
    expect(texteDItineraireAAfficher({ [cle]: faux }, GR7, ZONE)).toBeNull()
    expect(texteDItineraireAAfficher({ 12345: entree }, GR7, ZONE)).toBeNull()
    expect(texteDItineraireAAfficher(null, GR7, ZONE)).toBeNull()
    expect(texteDItineraireAAfficher({ [cle]: null }, GR7, ZONE)).toBeNull()
  })
})

describe('candidatsDesItineraires', () => {
  it('lit les extraits publiés, et rend les mêmes faits après leur aller-retour', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'zones-'))
    writeFileSync(
      join(dossier, 'pilat.json'),
      ecrireLExtrait({ zoneKey: 'pilat', label: 'PNR du Pilat', fetchedAt: '2026-12-27T00:00:00Z', itineraries: ZONE }),
    )
    const candidats = await candidatsDesItineraires(dossier)
    expect(candidats.find((c) => c.cle === String(GR7.osmRelationId))?.faits).toEqual(faitsDItineraire(GR7, ZONE))
    expect(await candidatsDesItineraires('')).toEqual([])
  })

  it('passe après les étapes et les zones : le budget du jour va d’abord à elles', () => {
    expect(REGISTRE.map((f) => f.nom)).toEqual(['gr-etapes', 'zones', 'itineraires'])
  })
})
