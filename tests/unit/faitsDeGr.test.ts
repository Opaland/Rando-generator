import { describe, it, expect } from 'vitest'
import { candidatDeGr, faitsDeGr, texteDeGrAAfficher } from '../../src/core/faitsDeGr.ts'
import { verdictDuTexte, CONSIGNE_GR } from '../../src/core/redactionClaude.ts'
import { buildRelationQuery } from '../../src/core/overpass.ts'
import type { Itinerary, PointOfInterest, TrailWay } from '../../src/core/types.ts'

const M = 1 / 111_320
const LAT = 42

function tronc(id: number, metres: number): TrailWay {
  // Un point tous les 100 m, comme un chemin réel : le refuge se cale sur
  // le point du tracé le plus proche.
  const coords: [number, number][] = []
  for (let d = 0; d <= metres; d += 100) coords.push([9, LAT + d * M])
  return { osmWayId: id, coords }
}

function gr(metres: number): Itinerary {
  return {
    osmRelationId: 7,
    ref: 'GR 20',
    name: 'GR 20 Principale',
    network: 'GR',
    ways: [tronc(1, metres)],
    totalMeters: metres,
    fetchedAt: '2026-12-25T00:00:00Z',
  }
}

function poi(kind: PointOfInterest['kind'], metres: number, name: string | null = null, lonDecalage = 0): PointOfInterest {
  return { id: `node/${kind}${metres}${lonDecalage}`, kind, name, lat: LAT + metres * M, lon: 9 + lonDecalage, details: {} as PointOfInterest['details'] }
}

describe('faitsDeGr', () => {
  it('découpe en étapes et cale sur un refuge, avec son nom', () => {
    const faits = faitsDeGr(gr(60_000), [poi('hut', 18_000, 'Refuge de l’Ortu')])
    expect(faits?.ref).toBe('GR 20')
    expect(faits?.etapes).toHaveLength(3)
    expect(faits?.etapes[0]).toEqual({ etape: 1, km: 18, couchage: { nom: 'Refuge de l’Ortu' } })
    expect(faits?.etapes[1]?.couchage).toBeNull()
    expect(faits?.km).toBeCloseTo(60, 0)
  })

  it('compte les points d’eau à portée du tracé, pas les lointains', () => {
    const faits = faitsDeGr(gr(60_000), [poi('water', 1_000), poi('water', 2_000), poi('water', 3_000, null, 0.1)])
    expect(faits?.pointsDEau).toBe(2)
  })

  it('dit la longueur que la fiche affiche, pas la somme des échantillons', () => {
    // Des chemins très courts comptent chacun au moins un échantillon : la
    // somme des étapes dépasse la longueur réelle (193 km pour 184 sur le GR 20).
    const court = { ...gr(60_000), totalMeters: 57_400 }
    expect(faitsDeGr(court, [])?.km).toBe(57.4)
  })

  // « Aucun repéré » (null) et « un abri sans nom » sont des faits opposés.
  it('distingue un couchage sans nom d’une étape sans couchage', () => {
    const faits = faitsDeGr(gr(60_000), [poi('hut', 18_000)])
    expect(faits?.etapes[0]?.couchage).toEqual({ nom: null })
    expect(faits?.etapes[1]?.couchage).toBeNull()
  })

  it('rend null pour un itinéraire trop court pour avoir des étapes', () => {
    expect(faitsDeGr(gr(20_000), [])).toBeNull()
  })

  it('les nombres des faits sont ceux qu’un texte peut citer', () => {
    const faits = faitsDeGr(gr(60_000), [poi('hut', 18_000, 'Refuge')])
    expect(verdictDuTexte('Trois étapes, la première de 18 km.', faits).montrable).toBe(true)
    expect(verdictDuTexte('La première étape fait 25 km.', faits).montrable).toBe(false)
  })
})

describe('la consigne et la requête d’un GR', () => {
  it('la consigne reprend les règles des nombres et interdit de dire qu’il manque un couchage', () => {
    expect(CONSIGNE_GR).toContain('Règles absolues')
    expect(CONSIGNE_GR).toContain('couchage à null')
    expect(CONSIGNE_GR).toContain('nom à null')
    expect(CONSIGNE_GR).toContain('Sans champ pointsDEau')
  })
  it('interroge la relation par son identifiant, avec les tags des chemins', () => {
    const q = buildRelationQuery(12484370)
    expect(q).toContain('relation(12484370)')
    expect(q).toContain('out meta geom')
    expect(q).toContain('way(r.itineraires)')
  })
})

describe('candidatDeGr', () => {
  const geometry = Array.from({ length: 601 }, (_, i) => ({ lat: LAT + i * 100 * M, lon: 9 }))
  const relation = {
    elements: [
      {
        type: 'relation',
        id: 7,
        tags: { ref: 'GR 20', name: 'GR 20 Principale', route: 'hiking' },
        members: [{ type: 'way', ref: 1, geometry }],
      },
    ],
  }
  const refuge = (i: number) => ({ type: 'node', id: i, lat: LAT + 18_000 * M, lon: 9, tags: { tourism: 'alpine_hut', name: 'Refuge' } })
  const points = { elements: [refuge(1)] }

  it('rend les faits, la clé de la relation et la source', () => {
    const c = candidatDeGr(relation, points, '2026-12-25T00:00:00Z')
    expect(c.candidat?.cle).toBe('7')
    expect(c.candidat?.sources).toEqual(['© les contributeurs d’OpenStreetMap (ODbL)'])
  })

  // Deux listes depuis #900 : les couchages et le reste, chacune plafonnée.
  it('n’écrit rien quand la liste des couchages est coupée', () => {
    const plein = { elements: Array.from({ length: 400 }, (_, i) => refuge(i)) }
    const c = candidatDeGr(relation, plein, '2026-12-26T00:00:00Z')
    expect(c.candidat).toBeNull()
    expect(c.raison).toContain('coupée')
  })

  it('écrit quand seule l’autre liste est coupée, en taisant les points d’eau', () => {
    const eau = (i: number) => ({ type: 'node', id: 1000 + i, lat: LAT + 1000 * M, lon: 9, tags: { amenity: 'drinking_water' } })
    const autresPleins = { elements: [refuge(1), ...Array.from({ length: 400 }, (_, i) => eau(i))] }
    const c = candidatDeGr(relation, autresPleins, '2026-12-26T00:00:00Z')
    expect(c.candidat).not.toBeNull()
    // Retiré, pas mis à null : rien à mal interpréter.
    expect(c.candidat?.faits).not.toHaveProperty('pointsDEau')
  })

  it.each([
    ['relation', { ...relation, remark: 'runtime error: timed out' }, points],
    ['points', relation, { ...points, remark: 'runtime error: timed out' }],
  ])('n’écrit rien sur une réponse %s partielle', (_, r, p) => {
    const c = candidatDeGr(r, p, '2026-12-25T00:00:00Z')
    expect(c.candidat).toBeNull()
    expect(c.raison).toContain('partielle')
  })
})

describe('texteDeGrAAfficher', () => {
  const entree = (texte: string) => ({
    '7': { cle: '7', texte, faits: {}, sources: ['© les contributeurs d’OpenStreetMap (ODbL)'] },
  })
  const refuges = [poi('hut', 18_000, 'Refuge')]

  it('montre le texte dont les nombres viennent des faits calculés ici, avec ses sources', () => {
    const t = texteDeGrAAfficher(entree('La première étape fait 18 km.'), gr(60_000), refuges)
    expect(t?.texte).toBe('La première étape fait 18 km.')
    expect(t?.sources).toHaveLength(1)
  })

  it('tait un texte dont un nombre ne correspond plus', () => {
    expect(texteDeGrAAfficher(entree('La première étape fait 25 km.'), gr(60_000), refuges)).toBeNull()
  })

  it('tait ce qui n’est pas pour cet itinéraire, et un fichier illisible', () => {
    const autre = { ...gr(60_000), osmRelationId: 8 }
    expect(texteDeGrAAfficher(entree('18 km.'), autre, refuges)).toBeNull()
    expect(texteDeGrAAfficher(null, gr(60_000), refuges)).toBeNull()
    expect(texteDeGrAAfficher([], gr(60_000), refuges)).toBeNull()
  })

  it('un texte écarté par la nuit ne se montre pas', () => {
    const refus = { '7': { cle: '7', refuse: true, faits: {}, sources: ['x'] } }
    expect(texteDeGrAAfficher(refus, gr(60_000), refuges)).toBeNull()
  })
})
