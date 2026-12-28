import { describe, it, expect } from 'vitest'
import type { FeatureCollection, LineString } from 'geojson'
import { runMatching } from '../../src/core/matching.ts'
import {
  itineraireDuReseau,
  lireLeReseauParcouru,
} from '../../src/core/reseauParcouru.ts'
import { STEP_METERS, type LonLat } from '../../src/core/types.ts'

/**
 * Le réseau du Département, compté (#909).
 *
 * Repères à 45,7° de latitude : 0,001° de longitude ≈ 77,7 m.
 */
const LAT = 45.7
const METRE_LAT = 1 / 111_195

function reseau(...lignes: LonLat[][]): FeatureCollection<LineString> {
  return {
    type: 'FeatureCollection',
    features: lignes.map((coordinates) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates },
    })),
  }
}

/** Une trace dense (≈ 8 m) le long d'un parallèle, décalée de `ecart` m au nord. */
function marche(lonDebut: number, lonFin: number, ecart = 3): LonLat[] {
  const points: LonLat[] = []
  for (let lon = lonDebut; lon <= lonFin + 1e-9; lon += 0.0001) {
    points.push([Number(lon.toFixed(6)), LAT + ecart * METRE_LAT])
  }
  return points
}

function compter(fond: FeatureCollection<LineString>, trace: LonLat[]) {
  const itineraire = itineraireDuReseau(fond, '2026-12-26T00:00:00Z', STEP_METERS)
  const { samples } = runMatching([itineraire], trace, {
    toleranceMeters: 50,
    computedAt: '2026-12-26T00:00:00Z',
  })
  return lireLeReseauParcouru(itineraire, samples, STEP_METERS)
}

// ≈ 1 554 m d'ouest en est, et son voisin de même longueur, 2 km plus au nord.
const SUIVIE: LonLat[] = [[4.5, LAT], [4.52, LAT]]
const AILLEURS: LonLat[] = [[4.5, LAT + 0.02], [4.52, LAT + 0.02]]

describe('le réseau du Département, compté (#909)', () => {
  it('compte la ligne suivie et pas sa voisine', () => {
    const lu = compter(reseau(SUIVIE, AILLEURS), marche(4.5, 4.52))
    expect(lu.totalMeters).toBeGreaterThan(3_100)
    expect(lu.totalMeters).toBeLessThan(3_120)
    expect(lu.doneMeters).toBeCloseTo(lu.totalMeters / 2, 0)
    expect(lu.pct).toBeCloseTo(50, 0)
  })

  it('ne peint que ce qui est compté', () => {
    const lu = compter(reseau(SUIVIE, AILLEURS), marche(4.5, 4.52))
    expect(lu.parcouru.features).toHaveLength(1)
    const [trait] = lu.parcouru.features
    expect(trait?.geometry.coordinates[0]?.[1]).toBe(LAT)
  })

  it('mesure la moitié d’une ligne marchée à moitié', () => {
    const lu = compter(reseau(SUIVIE), marche(4.5, 4.51))
    expect(lu.pct).toBeGreaterThan(45)
    expect(lu.pct).toBeLessThan(58)
    // Le trait peint s'arrête avec la marche, il ne va pas au bout de la ligne.
    const fin = lu.parcouru.features[0]?.geometry.coordinates.at(-1)?.[0] ?? 0
    expect(fin).toBeLessThan(4.512)
  })

  it('compte un tronçon court pour sa longueur, pas pour un pas d’échantillonnage', () => {
    // 0,0008° ≈ 62 m : un seul échantillon, que le pas compterait pour 100 m.
    const court: LonLat[] = [[4.5, LAT], [4.5008, LAT]]
    const lu = compter(reseau(court), marche(4.4995, 4.5015))
    expect(lu.totalMeters).toBeGreaterThan(55)
    expect(lu.totalMeters).toBeLessThan(70)
    expect(lu.doneMeters).toBe(lu.totalMeters)
    // Et il est peint en entier : un tronçon compté qu'on ne voit pas serait un chiffre sans preuve.
    expect(lu.parcouru.features[0]?.geometry.coordinates).toEqual(court)
  })

  it('garde la règle du réseau compté : couper un chemin ne le parcourt pas', () => {
    const traversee: LonLat[] = []
    for (let k = -40; k <= 40; k += 1) traversee.push([4.51, LAT + k * 10 * METRE_LAT])
    const lu = compter(reseau(SUIVIE), traversee)
    expect(lu.doneMeters).toBe(0)
    expect(lu.parcouru.features).toHaveLength(0)
  })

  it('ne crédite pas une antenne courte dont la trace ne touche que le pied', () => {
    // 62 m plein nord, depuis un point de la trace ou vers lui : un seul
    // échantillon, posé au départ. Sans le jumeau, le sens « depuis la
    // trace » était crédité en entier (revue du 26/12).
    const pied: LonLat = [4.51, LAT]
    const bout: LonLat = [4.51, LAT + 62 * METRE_LAT]
    for (const antenne of [[pied, bout], [bout, pied]]) {
      const lu = compter(reseau(antenne), marche(4.5, 4.52, 0))
      expect(lu.totalMeters).toBeGreaterThan(55)
      expect(lu.doneMeters).toBe(0)
      expect(lu.parcouru.features).toHaveLength(0)
    }
  })

  it('ne compte qu’une fois un chemin que le jeu publie deux fois', () => {
    // Deux itinéraires du Département sur le même chemin, l'un numérisé à
    // l'envers : 31,6 % du linéaire des Côtes-d'Armor est dans ce cas.
    const retour = [...SUIVIE].reverse()
    const lu = compter(reseau(SUIVIE, SUIVIE, retour), marche(4.5, 4.52))
    expect(lu.totalMeters).toBeGreaterThan(1_540)
    expect(lu.totalMeters).toBeLessThan(1_570)
    expect(lu.doneMeters).toBeCloseTo(lu.totalMeters, 0)
    expect(lu.parcouru.features).toHaveLength(1)
  })

  it('rend zéro, et pas NaN, pour un réseau vide ou sans trace', () => {
    expect(compter(reseau(), marche(4.5, 4.52))).toMatchObject({ doneMeters: 0, totalMeters: 0, pct: 0 })
    expect(compter(reseau(SUIVIE), []).pct).toBe(0)
  })
})

/*
  #1056 : deux itinéraires du Département partagent souvent une **portion**,
  pas la ligne entière (32 % du linéaire compté dans les Côtes-d'Armor). Elle
  se compte une fois, sur l'identité exacte des segments : aucun seuil.
*/
describe('une portion partagée par deux itinéraires (#1056)', () => {
  const A: LonLat = [4.5, LAT]
  const B: LonLat = [4.51, LAT]
  const C: LonLat = [4.52, LAT]
  const D: LonLat = [4.53, LAT]
  const unTiers = (lu: { totalMeters: number }) => lu.totalMeters / 3

  it('entre une seule fois dans le total et dans le parcouru', () => {
    const lu = compter(reseau([A, B, C], [B, C, D]), marche(4.5, 4.53))
    const seule = compter(reseau([A, B, C, D]), marche(4.5, 4.53))
    expect(lu.totalMeters).toBeCloseTo(seule.totalMeters, 3)
    expect(lu.doneMeters).toBeCloseTo(lu.totalMeters, 3)
  })

  it('ne vaut pas deux quand on ne marche qu’elle', () => {
    const lu = compter(reseau([A, B, C], [B, C, D]), marche(4.51, 4.52))
    expect(lu.doneMeters).toBeGreaterThan(unTiers(lu) * 0.9)
    expect(lu.doneMeters).toBeLessThan(unTiers(lu) * 1.2)
  })

  it('est reconnue quand le second la numérise à l’envers', () => {
    const lu = compter(reseau([A, B, C], [D, C, B]), marche(4.5, 4.53))
    const seule = compter(reseau([A, B, C, D]), marche(4.5, 4.53))
    expect(lu.totalMeters).toBeCloseTo(seule.totalMeters, 3)
  })

  it('se compte une fois aussi dans un aller-retour d’une même ligne', () => {
    const lu = compter(reseau([A, B, C, B]), marche(4.5, 4.52))
    const seule = compter(reseau([A, B, C]), marche(4.5, 4.52))
    expect(lu.totalMeters).toBeCloseTo(seule.totalMeters, 3)
    expect(lu.doneMeters).toBeCloseTo(lu.totalMeters, 3)
  })

  it('reste créditée à qui marche le second, quand elle est courte', () => {
    // Y arrive du sud, suit X sur 80 m entre deux échantillons de X, repart
    // au nord. Découper les lignes ne laissait à X qu’un échantillon sur ces
    // 80 m, que la règle de continuité efface (relecture adverse du 28/12).
    const O: LonLat = [4.5, LAT]
    const E: LonLat = [4.526, LAT]
    const P: LonLat = [4.512355, LAT]
    const Q: LonLat = [4.513385, LAT]
    const sud: LonLat = [4.512355, LAT - 500 * METRE_LAT]
    const nord: LonLat = [4.513385, LAT + 500 * METRE_LAT]
    const X: LonLat[] = [O, P, Q, E]
    const Y: LonLat[] = [sud, P, Q, nord]
    const trace: LonLat[] = []
    for (let m = 500; m >= 0; m -= 8) trace.push([P[0], LAT - m * METRE_LAT])
    trace.push(...marche(P[0], Q[0], 0))
    for (let m = 0; m <= 500; m += 8) trace.push([Q[0], LAT + m * METRE_LAT])
    const lu = compter(reseau(X, Y), trace)
    // Y mesure 1 080 m : marché en entier, il est crédité en entier.
    expect(lu.doneMeters).toBeGreaterThan(1_070)
  })
})
