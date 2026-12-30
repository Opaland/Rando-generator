// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ParcoursDeclare } from '../../src/core/declaratif.ts'
import type { MatchResult } from '../../src/core/matching.ts'
import { TOUJOURS, type Periode } from '../../src/core/periode.ts'
import type { Itinerary, LonLat, Track } from '../../src/core/types.ts'
import { useAppStore } from '../../src/store/appStore.ts'

/**
 * Le bilan d'une période (#803), à l'unité : quels chiffres il montre pendant
 * et après un calcul. La vague de mutation du 30/12 l'a trouvé sans un seul
 * test unitaire ; `periode.spec.ts` ne garde que le résultat final.
 *
 * Les calculs se terminent à la main : c'est leur ordre qui est en jeu.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface Demande {
  itineraries: Itinerary[]
  trackPoints: LonLat[]
  toleranceMeters: number
}
const calculs: { demande: Demande; finir: (nom: string) => Promise<void> }[] = []
vi.mock('../../src/store/matchingClient.ts', () => ({
  computeMatching: (demande: Demande) =>
    new Promise<MatchResult>((resoudre) => {
      calculs.push({
        demande,
        finir: (nom) =>
          act(async () => {
            resoudre(resultat(nom))
            await Promise.resolve()
          }),
      })
    }),
}))
const { useBilanDePeriode } = await import('../../src/store/bilanDePeriode.ts')

/** Un résultat reconnaissable à son nom : ce test ne regarde pas les chiffres. */
const resultat = (nom: string) => ({ nom }) as unknown as MatchResult
const sortie = (id: string, date: string | null, lon: number): Track => ({
  id,
  filename: `${id}.gpx`,
  points: [
    [lon, 45],
    [lon + 0.001, 45],
  ],
  date,
  importedAt: '2026-12-29T00:00:00Z',
  elevationGain: null,
})
const zone = (id: number) => [{ osmRelationId: id }] as Itinerary[]
const en = (annee: string): Periode => ({ genre: 'dates', du: `${annee}-01-01`, au: `${annee}-12-31` })

const EN_2025 = sortie('2025', '2025-06-01T10:00:00Z', 5)
const EN_2026 = sortie('2026', '2026-06-01T10:00:00Z', 6)
const SANS_DATE = sortie('sans', null, 7)
const COCHE = { itineraryId: 1, date: '2026-05-01' } as ParcoursDeclare

const etatInitial = { ...useAppStore.getState() }
let racine: Root
let bilan: ReturnType<typeof useBilanDePeriode>

function Sonde({ periode }: { periode: Periode }) {
  const rendu = useBilanDePeriode(periode)
  useEffect(() => {
    bilan = rendu
  })
  return null
}
const choisir = (periode: Periode) => {
  act(() => {
    racine.render(createElement(Sonde, { periode }))
  })
}
const dernier = () => calculs.at(-1) as (typeof calculs)[number]

beforeEach(() => {
  calculs.length = 0
  useAppStore.setState(etatInitial, true)
  useAppStore.setState({
    tracks: [EN_2025, EN_2026, SANS_DATE],
    parcoursDeclares: [COCHE],
    itineraries: zone(1),
    toleranceMeters: 50,
    matching: resultat('toujours'),
  })
  racine = createRoot(document.createElement('div'))
})
afterEach(() => {
  act(() => {
    racine.unmount()
  })
})

describe('useBilanDePeriode', () => {
  it('« depuis toujours » rend la progression, sans rien recalculer', () => {
    choisir(TOUJOURS)
    expect(bilan).toMatchObject({ matching: resultat('toujours'), libelle: null, note: null, enCalcul: false })
    expect(bilan.tracks).toHaveLength(3)
    expect(calculs).toHaveLength(0)
  })

  it('ne compte que les sorties de la période, avec la tolérance réglée', async () => {
    choisir(en('2026'))
    expect(calculs).toHaveLength(1)
    expect(dernier().demande).toMatchObject({ trackPoints: EN_2026.points, toleranceMeters: 50 })
    // Tant que le calcul court, les chiffres d'avant restent, et le disent.
    expect(bilan).toMatchObject({ matching: resultat('toujours'), libelle: null, enCalcul: true })
    expect(bilan.note?.sansDate).toMatch(/1 sortie/)

    await dernier().finir('2026')
    expect(bilan).toMatchObject({
      matching: resultat('2026'),
      tracks: [EN_2026],
      declares: [COCHE],
      libelle: 'en 2026',
      enCalcul: false,
    })
  })

  it('un calcul dépassé n’écrase pas celui de la période choisie ensuite', async () => {
    choisir(en('2025'))
    const lent = dernier()
    choisir(en('2026'))
    await dernier().finir('2026')
    await lent.finir('2025')
    expect(bilan).toMatchObject({ matching: resultat('2026'), libelle: 'en 2026', enCalcul: false })
  })

  it('d’une période à l’autre, garde les chiffres et leur libellé jusqu’aux suivants', async () => {
    choisir(en('2025'))
    await dernier().finir('2025')
    choisir(en('2026'))
    expect(bilan).toMatchObject({ matching: resultat('2025'), libelle: 'en 2025', enCalcul: true })
  })

  it('une autre zone n’hérite pas des chiffres de la précédente', async () => {
    choisir(en('2026'))
    await dernier().finir('zone 1')
    act(() => {
      useAppStore.setState({ itineraries: zone(2), matching: resultat('toujours, zone 2') })
    })
    expect(bilan).toMatchObject({ matching: resultat('toujours, zone 2'), libelle: null, enCalcul: true })
    await dernier().finir('zone 2')
    expect(bilan).toMatchObject({ matching: resultat('zone 2'), enCalcul: false })
  })

  it('une tolérance changée se recalcule', async () => {
    choisir(en('2026'))
    await dernier().finir('à 50 m')
    act(() => {
      useAppStore.setState({ toleranceMeters: 100 })
    })
    expect(bilan.enCalcul).toBe(true)
    expect(dernier().demande.toleranceMeters).toBe(100)
  })

  it('deux dates dans le désordre se disent, et ne se comptent pas', () => {
    choisir({ genre: 'dates', du: '2026-12-31', au: '2026-01-01' })
    expect(bilan).toMatchObject({ note: { inversee: true }, enCalcul: false })
    expect(calculs).toHaveLength(0)
  })
})
