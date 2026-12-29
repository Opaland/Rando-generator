// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ItineraryList } from '../../src/components/ItineraryList.tsx'
import { ReseauxDeLaLegende } from '../../src/components/ReseauxDeLaLegende.tsx'
import type { ItineraryFacts } from '../../src/core/discovery.ts'
import type { Itinerary, Network } from '../../src/core/types.ts'
import { NETWORK_EXPLANATIONS } from '../../src/lib/networkDisplay.ts'
import {
  DETOUR_EAU,
  DUREE_ANNONCEE,
  DUREE_ESTIMEE,
  TRACE_INCOMPLET_EXPLIQUE,
  signesPresents,
  type LigneAExpliquer,
} from '../../src/lib/signesDeLaListe.ts'
import { useAppStore } from '../../src/store/appStore.ts'

/** #763 — ce que les infobulles étaient seules à dire. */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const itin: Itinerary = {
  osmRelationId: 1,
  name: 'Sentier du lac',
  network: 'PR',
  ref: null,
  ways: [
    {
      osmWayId: 10,
      coords: [
        [4.5, 45.4],
        [4.51, 45.4],
      ],
    },
  ],
  totalMeters: 780,
  fetchedAt: '2026-12-29T00:00:00Z',
}

const faits = (partiel: Partial<ItineraryFacts> = {}): ItineraryFacts => ({
  meters: 5_000,
  gainMeters: 200,
  minutes: 90,
  minutesSource: 'estimated',
  shape: 'linear',
  awayMeters: null,
  entierementRoulant: false,
  ...partiel,
})

const ligne = (partiel: Partial<LigneAExpliquer> = {}): LigneAExpliquer => ({
  itin,
  facts: undefined,
  eau: undefined,
  troue: false,
  pct: 0,
  ...partiel,
})

const termes = (lignes: LigneAExpliquer[], seuil = 95) =>
  signesPresents(lignes, seuil).map((s) => s.terme)

describe('signesPresents', () => {
  it('ne dit rien quand aucun signe n’est là', () => {
    expect(signesPresents([], 95)).toEqual([])
    expect(signesPresents([ligne()], 95)).toEqual([])
  })

  it('n’explique que les signes présents', () => {
    expect(termes([ligne({ troue: true })])).toEqual(['⚠'])
    expect(termes([ligne({ facts: faits() })])).toEqual(['≈', 'facile, moyen, soutenu'])
    expect(termes([ligne({ facts: faits({ minutesSource: 'published' }) })])).toEqual([
      'durée sans ≈',
      'facile, moyen, soutenu',
    ])
    expect(termes([ligne({ facts: faits({ gainMeters: null }) })])).toContain('sans dénivelé')
    expect(termes([ligne({ facts: faits(), eau: 0 })])).toContain('eau à…')
    expect(termes([ligne({ facts: faits(), eau: null })])).not.toContain('eau à…')
  })

  it('suit le seuil « bouclé » réglé', () => {
    expect(termes([ligne({ pct: 92 })], 95)).toEqual([])
    expect(signesPresents([ligne({ pct: 92 })], 90)).toEqual([
      { terme: '✓', sens: 'Itinéraire bouclé (au moins 90 % parcourus)' },
    ])
  })

  it('dit les phrases des infobulles, et les deux bornes de l’effort', () => {
    const sens = signesPresents(
      [
        ligne({ troue: true, facts: faits(), eau: 300 }),
        ligne({ facts: faits({ minutesSource: 'published' }) }),
      ],
      95,
    ).map((s) => s.sens)
    expect(sens).toEqual([
      TRACE_INCOMPLET_EXPLIQUE,
      DUREE_ESTIMEE,
      DUREE_ANNONCEE,
      DETOUR_EAU,
      'Effort estimé d’après la durée : facile jusqu’à 2 h 30, moyen jusqu’à 5 h, soutenu au-delà',
    ])
    expect(sens.join()).not.toMatch(/cotation|niveau|FFR|officiel/i)
  })
})

describe('les explications dépliables', () => {
  let racine: Root
  let hote: HTMLElement

  beforeEach(() => {
    hote = document.createElement('div')
    document.body.append(hote)
    racine = createRoot(hote)
  })

  afterEach(() => {
    act(() => {
      racine.unmount()
    })
    hote.remove()
    useAppStore.setState({ itineraries: [] })
  })

  it('la liste en porte une seule, repliée, hors des lignes', () => {
    useAppStore.setState({
      itineraries: [itin, { ...itin, osmRelationId: 2, name: 'Sentier du bois' }],
    })
    act(() => {
      racine.render(createElement(ItineraryList))
    })
    const signes = hote.querySelectorAll<HTMLDetailsElement>('[data-testid="signes"]')
    expect(signes).toHaveLength(1)
    expect(signes[0]?.open).toBe(false)
    expect(signes[0]?.textContent).toContain(DUREE_ESTIMEE)
    expect(signes[0]?.closest('[data-testid="itinerary-list"]')).toBeNull()
  })

  it('la légende définit chaque réseau qu’elle nomme, et lui seul', () => {
    const nommes: Network[] = ['GR', 'PR']
    act(() => {
      racine.render(createElement(ReseauxDeLaLegende, { reseaux: nommes }))
    })
    const texte = hote.querySelector('[data-testid="legende-definitions"]')?.textContent
    for (const reseau of nommes) expect(texte).toContain(NETWORK_EXPLANATIONS[reseau])
    expect(texte).not.toContain(NETWORK_EXPLANATIONS.GRP)
    expect(hote.querySelector('details')?.open).toBe(false)
  })
})
