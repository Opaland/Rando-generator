// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Itinerary } from '../../src/core/types.ts'

/**
 * Une ligne dont rien n'a changé n'est pas redessinée (#1127). Sur la Savoie,
 * chaque lettre tapée dans le filtre en redessinait 535.
 *
 * `FaitsDeLaLigne` est rendue une fois par ligne : la compter, c'est compter
 * les lignes redessinées.
 */
const lignes: number[] = []
vi.mock('../../src/components/FaitsDeLaLigne.tsx', () => ({
  FaitsDeLaLigne: ({ itin }: { itin: Itinerary }) => {
    lignes.push(itin.osmRelationId)
    return null
  },
}))

const { ItineraryList } = await import('../../src/components/ItineraryList.tsx')
const { useAppStore } = await import('../../src/store/appStore.ts')
const initial = { ...useAppStore.getState() }

const itineraire = (id: number): Itinerary => ({
  osmRelationId: id,
  ref: `PR ${String(id)}`,
  name: null,
  network: 'PR',
  ways: [{ osmWayId: id, coords: [[4.5, 45 + id / 100], [4.51, 45 + id / 100]] }],
  totalMeters: 780,
  fetchedAt: '2026-12-30T00:00:00Z',
})

describe('la liste des itinéraires', () => {
  afterEach(() => {
    useAppStore.setState(initial, true)
  })

  it('ne redessine que les lignes touchées par une sélection', () => {
    useAppStore.setState({ itineraries: [1, 2, 3, 4].map(itineraire) })
    const racine = createRoot(document.createElement('div'))
    act(() => {
      racine.render(createElement(ItineraryList))
    })
    expect([...new Set(lignes)].sort()).toEqual([1, 2, 3, 4])

    lignes.length = 0
    act(() => {
      useAppStore.setState({ selectedItineraryId: 3 })
    })
    expect([...new Set(lignes)]).toEqual([3])
    act(() => {
      racine.unmount()
    })
  })
})
