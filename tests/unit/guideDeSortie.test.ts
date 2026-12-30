import { describe, expect, it } from 'vitest'
import { OUTILS_DU_GUIDE, PROPOSER, executerOutilDuGuide, propositionsRetenues } from '../../src/core/guideDeSortie.ts'
import type { CompletionResult, Itinerary, LonLat, Network } from '../../src/core/types.ts'

/**
 * Le guide de sortie : Claude choisit parmi les itinéraires publics de la
 * zone chargée, par des outils qui cherchent ici. Il ne reçoit ni position,
 * ni coordonnée, ni itinéraire personnel.
 */
function itineraire(id: number, nom: string, metres: number, network: Network = 'PR', boucle = false): Itinerary {
  const depart: LonLat = [4.5123, 45.4123]
  const fin: LonLat = boucle ? depart : [4.6, 45.5]
  return {
    osmRelationId: id,
    ref: null,
    name: nom,
    network,
    ways: [{ osmWayId: id, coords: boucle ? [depart, [4.55, 45.45], fin] : [depart, fin] }],
    totalMeters: metres,
    fetchedAt: '2026-12-01T00:00:00Z',
  }
}

const donnees = {
  itineraires: [
    itineraire(1, 'Boucle des crêtes', 8_000, 'PR', true),
    itineraire(2, 'Tour du barrage', 14_000),
    itineraire(3, 'Chez Mamie', 3_000, 'PERSO'),
    itineraire(4, 'Sentier terminé', 4_000),
  ],
  resultats: [
    { itineraryId: 1, doneMeters: 2_000, totalMeters: 8_000, pct: 25, computedAt: '' },
    { itineraryId: 4, doneMeters: 4_000, totalMeters: 4_000, pct: 100, computedAt: '' },
  ] as CompletionResult[],
  seuilBoucle: 95,
  coches: new Set<number>(),
}

const chercher = (entree: unknown, d = donnees) =>
  executerOutilDuGuide('chercher_itineraires', entree, d) as {
    trouves: number
    itineraires: Record<string, unknown>[]
  }

describe('chercher_itineraires', () => {
  it('rend les itinéraires publics avec leurs faits, sans coordonnée ni itinéraire personnel', () => {
    const r = chercher({})
    expect(r.trouves).toBe(3)
    expect(r.itineraires.map((i) => i.id).sort()).toEqual([1, 2, 4])
    expect(r.itineraires.find((i) => i.id === 1)).toMatchObject({
      nom: 'Boucle des crêtes',
      km: 8,
      forme: 'boucle',
      pct: 25,
      kmRestants: 6,
      duree: '2 h',
      dureeEstimee: true,
    })
    expect(JSON.stringify(r)).not.toMatch(/Mamie|45\.4|4\.51/)
  })

  it('filtre sur la longueur, la boucle, le non terminé et le nom', () => {
    expect(chercher({ maxKm: 10, minKm: 5 }).itineraires.map((i) => i.id)).toEqual([1])
    expect(chercher({ boucle: true }).itineraires.map((i) => i.id)).toEqual([1])
    expect(chercher({ nonTermines: true }).itineraires.map((i) => i.id).sort()).toEqual([1, 2])
    expect(chercher({ nom: 'BARRAGE' }).itineraires.map((i) => i.id)).toEqual([2])
  })

  it('« pas encore terminé » suit le seuil « bouclé » de l’application, pas 100 %', () => {
    // Une vraie trace n'atteint presque jamais 100 % : à 97 %, la fiche dit « bouclé ».
    const presque = {
      ...donnees,
      resultats: donnees.resultats.map((r) => (r.itineraryId === 4 ? { ...r, pct: 97 } : r)),
    }
    const ids = (d: typeof donnees) => chercher({ nonTermines: true }, d).itineraires.map((i) => i.id)
    expect(ids(presque)).toEqual([1, 2])
    expect(ids({ ...presque, seuilBoucle: 98 })).toEqual([4, 1, 2])
  })

  it('range les bouclés en dernier : il ne reste rien à y finir', () => {
    expect(chercher({}).itineraires.map((i) => i.id)).toEqual([1, 2, 4])
  })

  it('un itinéraire coché à la main n’est ni « pas encore fait », ni à 0 %', () => {
    const coche = { ...donnees, coches: new Set([2]) }
    expect(chercher({ nonTermines: true }, coche).itineraires.map((i) => i.id)).toEqual([1])
    expect(chercher({}, coche).itineraires.find((i) => i.id === 2)).toMatchObject({
      dejaFait: true,
      pct: null,
      kmRestants: null,
    })
    // Coché et effleuré par une autre sortie : la part se dit, pas un reste à faire.
    expect(chercher({}, { ...donnees, coches: new Set([1]) }).itineraires.find((i) => i.id === 1)).toMatchObject({
      dejaFait: true,
      pct: 25,
      kmRestants: null,
    })
  })

  it('dit ce qui est déjà fait, et se tait tant que ce n’est pas calculé', () => {
    const faits = (d: typeof donnees) =>
      Object.fromEntries(chercher({}, d).itineraires.map((i) => [String(i.id), i.dejaFait]))
    expect(faits(donnees)).toEqual({ 1: false, 2: false, 4: true })
    expect(faits({ ...donnees, resultats: null as never, coches: new Set([2]) })).toEqual({ 1: null, 2: true, 4: null })
  })

  it('sans appariement, ne prétend pas savoir ce qui est parcouru', () => {
    const r = chercher({ nonTermines: true }, { ...donnees, resultats: null as never })
    expect(r).toEqual({ erreur: expect.stringContaining('pas encore calculé') as string })
    expect(chercher({}, { ...donnees, resultats: null as never }).itineraires[0]).toMatchObject({ pct: null })
  })

  it('refuse une valeur hors limites plutôt que de la deviner', () => {
    expect(chercher({ maxKm: -1 })).toEqual({ erreur: expect.any(String) as string })
    expect(chercher({ maxKm: 'dix' })).toEqual({ erreur: expect.any(String) as string })
  })

  it('n’en rend pas plus de quinze, et dit combien il en a trouvé', () => {
    const beaucoup = Array.from({ length: 40 }, (_, i) => itineraire(i + 1, `PR ${String(i)}`, 5_000))
    const r = chercher({}, { ...donnees, itineraires: beaucoup, resultats: [] })
    expect(r.trouves).toBe(40)
    expect(r.itineraires).toHaveLength(15)
  })
})

describe('proposer_sorties', () => {
  it('accepte des itinéraires publics existants, trois au plus', () => {
    const entree = { propositions: [{ id: 1, raison: 'Une boucle.' }] }
    expect(executerOutilDuGuide(PROPOSER, entree, donnees)).toEqual({ recu: 1 })
    expect(propositionsRetenues(entree)).toEqual([{ id: 1, raison: 'Une boucle.' }])
  })

  it('refuse un itinéraire inconnu ou personnel, et une liste vide ou trop longue', () => {
    for (const propositions of [
      [{ id: 3, raison: 'x' }],
      [{ id: 99, raison: 'x' }],
      [{ id: 1, raison: '  ' }],
      [],
      [1, 2, 4, 1].map((id) => ({ id, raison: 'x' })),
    ]) {
      expect(executerOutilDuGuide(PROPOSER, { propositions }, donnees)).toHaveProperty('erreur')
    }
  })
})

it('les outils sont stricts et fermés', () => {
  for (const outil of OUTILS_DU_GUIDE) {
    expect(outil.strict).toBe(true)
    expect(outil.input_schema.additionalProperties).toBe(false)
  }
  expect(OUTILS_DU_GUIDE.map((o) => o.name)).toContain(PROPOSER)
})
