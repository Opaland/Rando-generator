// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MapLegend } from '../../src/components/MapLegend.tsx'
import type { Itinerary, Network } from '../../src/core/types.ts'
import { direLesMasques } from '../../src/lib/reseauxMasques.ts'
import { useAppStore } from '../../src/store/appStore.ts'
import { useReseauxVisibles } from '../../src/store/reseauxVisibles.ts'

/** #759 — la carte dit ce que le filtre de réseau masque, et le rend. */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('direLesMasques', () => {
  it.each<[string, { network: Network; nombre: number }[], string]>([
    ['un seul', [{ network: 'GR', nombre: 1 }], '1 GR masqué'],
    ['plusieurs', [{ network: 'GR', nombre: 3 }], '3 GR masqués'],
    [
      'deux réseaux',
      [
        { network: 'INTERNATIONAL', nombre: 4 },
        { network: 'GR', nombre: 23 },
      ],
      '4 INTER, 23 GR masqués',
    ],
    // Un de chaque font deux : le pluriel tient au total.
    [
      'un de chaque',
      [
        { network: 'INTERNATIONAL', nombre: 1 },
        { network: 'GR', nombre: 1 },
      ],
      '1 INTER, 1 GR masqués',
    ],
    ['une boucle', [{ network: 'LOCAL', nombre: 1 }], '1 boucle masquée'],
    ['des boucles', [{ network: 'LOCAL', nombre: 2 }], '2 boucles masquées'],
    [
      'des boucles et des GR',
      [
        { network: 'GR', nombre: 3 },
        { network: 'LOCAL', nombre: 2 },
      ],
      '3 GR, 2 boucles masqués',
    ],
    ['sans « ? »', [{ network: 'INCONNU', nombre: 2 }], '2 sans réseau déclaré masqués'],
  ])('%s', (_, masques, attendu) => {
    const { compte, participe, pluriel } = direLesMasques(masques)
    expect(`${compte} ${participe}`).toBe(attendu)
    expect(pluriel).toBe(participe.endsWith('s'))
  })
})

const itineraire = (network: Network, osmRelationId: number): Itinerary => ({
  osmRelationId,
  name: `${network} ${String(osmRelationId)}`,
  network,
  ref: null,
  ways: [],
  totalMeters: 0,
  fetchedAt: '2026-12-29T00:00:00Z',
})

describe('la ligne de la légende', () => {
  let racine: Root
  let hote: HTMLElement
  const ligne = () => hote.querySelector<HTMLButtonElement>('[data-testid="carte-masques"]')

  beforeEach(() => {
    useAppStore.setState({
      itineraries: [1, 2, 3].map((i) => itineraire('GR', i)),
      detailItineraryId: null,
      drawMode: false,
    })
    useReseauxVisibles.setState({ reseauxVisibles: ['PR'] })
    // La carte de MapLibre, réduite à ce que le focus vise.
    document.body.innerHTML = '<canvas class="maplibregl-canvas" tabindex="0"></canvas><div></div>'
    hote = document.body.querySelector('div') as HTMLElement
    racine = createRoot(hote)
    act(() => {
      racine.render(createElement(MapLegend))
    })
  })
  afterEach(() => {
    act(() => {
      racine.unmount()
    })
    useAppStore.setState({ itineraries: [], detailItineraryId: null, drawMode: false })
  })

  it('paraît même quand la légende n’a rien d’autre à nommer', () => {
    expect(ligne()?.textContent).toBe('3 GR masqués — afficher')
    expect(hote.querySelector('[data-reseau]')).toBeNull()
  })

  it('rend le réseau d’un toucher, s’efface, et rend le focus à la carte', async () => {
    ligne()?.focus()
    act(() => {
      ligne()?.click()
    })
    expect(ligne()).toBeNull()
    expect(hote.querySelector('[data-reseau="GR"]')).not.toBeNull()
    await vi.waitFor(() => {
      expect(document.activeElement?.className).toBe('maplibregl-canvas')
    })
  })

  it('s’efface pendant qu’une fiche est ouverte ou qu’on trace', () => {
    act(() => {
      useAppStore.setState({ detailItineraryId: 1 })
    })
    expect(ligne()).toBeNull()
    act(() => {
      useAppStore.setState({ detailItineraryId: null, drawMode: true })
    })
    expect(ligne()).toBeNull()
    act(() => {
      useAppStore.setState({ drawMode: false })
    })
    expect(ligne()).not.toBeNull()
  })

  it('n’existe pas quand rien n’est masqué', () => {
    act(() => {
      useReseauxVisibles.setState({ reseauxVisibles: ['GR', 'PR'] })
    })
    expect(ligne()).toBeNull()
  })
})
