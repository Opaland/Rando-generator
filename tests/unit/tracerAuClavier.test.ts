// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { Map as MaplibreMap } from 'maplibre-gl'
import { ViseurDuTrace } from '../../src/components/ViseurDuTrace.tsx'
import { useAppStore } from '../../src/store/appStore.ts'

/**
 * Le branchement du tracé au clavier (#758) sur une carte factice : quelles
 * touches posent, et que le point posé est celui que montre le viseur. Le
 * vrai canevas est éprouvé par `tests/e2e/tracer-au-clavier.spec.ts`.
 */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let racine: Root
let conteneur: HTMLElement
let canevas: HTMLCanvasElement
const poser = vi.fn()
const depart = useAppStore.getState()

const viseur = () => document.querySelector<SVGElement>('[data-testid="viseur-trace"]')

function touche(key: string, options: KeyboardEventInit = {}): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  act(() => {
    canevas.dispatchEvent(e)
  })
  return e
}

function tracer(drawMode: boolean) {
  act(() => {
    useAppStore.setState({ drawMode })
  })
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  conteneur = document.createElement('div')
  conteneur.getBoundingClientRect = () => new DOMRect(100, 50, 600, 400)
  canevas = document.createElement('canvas')
  canevas.tabIndex = 0
  conteneur.append(canevas)
  const hote = document.createElement('div')
  document.body.append(conteneur, hote)
  const carte = {
    getCanvas: () => canevas,
    getContainer: () => conteneur,
    // Une projection reconnaissable : un pixel vaut un millième de degré.
    unproject: ([x, y]: [number, number]) => ({ lng: x / 1000, lat: y / 1000 }),
  } as unknown as MaplibreMap
  useAppStore.setState({ addDrawPoint: poser, drawMode: true })
  racine = createRoot(hote)
  act(() => {
    racine.render(createElement(ViseurDuTrace, { mapRef: { current: carte }, ready: true }))
  })
  // Le focus arrive par la souris, puis une touche montre le viseur.
  act(() => {
    canevas.focus()
    canevas.dispatchEvent(new Event('pointerdown'))
  })
})

afterEach(() => {
  act(() => {
    racine.unmount()
  })
  document.body.replaceChildren()
  useAppStore.setState(depart, true)
  poser.mockReset()
  vi.unstubAllGlobals()
})

describe('tracer au clavier', () => {
  it('la première touche après la souris montre le viseur, sans rien poser', () => {
    expect(viseur()).toBeNull()
    touche('Enter')
    expect(viseur()).not.toBeNull()
    expect(poser).not.toHaveBeenCalled()
  })

  it('Entrée et Espace posent sous le viseur', () => {
    touche('ArrowRight')
    expect(viseur()?.style.left).toBe('300px')
    expect(viseur()?.style.top).toBe('200px')
    touche('Enter')
    expect(poser).toHaveBeenLastCalledWith([0.3, 0.2])
    // Espace, sinon, ferait défiler la page.
    expect(touche(' ').defaultPrevented).toBe(true)
    expect(poser).toHaveBeenCalledTimes(2)
  })

  it('ne pose ni en rafale, ni avec un modificateur, ni aux flèches', () => {
    touche('ArrowRight')
    touche('Enter', { repeat: true })
    touche('Enter', { ctrlKey: true })
    touche('Enter', { altKey: true })
    touche('Enter', { metaKey: true })
    touche('ArrowLeft')
    expect(viseur()).not.toBeNull()
    expect(poser).not.toHaveBeenCalled()
  })

  it('hors mode tracé : ni viseur, ni étape, ni touche retenue', () => {
    touche('ArrowRight')
    tracer(false)
    expect(viseur()).toBeNull()
    expect(touche('Enter').defaultPrevented).toBe(false)
    expect(touche(' ').defaultPrevented).toBe(false)
    expect(viseur()).toBeNull()
    expect(poser).not.toHaveBeenCalled()
  })

  it('le viseur part avec le focus, et quand la souris reprend la carte', () => {
    touche('ArrowRight')
    act(() => {
      canevas.dispatchEvent(new Event('pointerdown'))
    })
    expect(viseur()).toBeNull()
    touche('ArrowRight')
    expect(viseur()).not.toBeNull()
    act(() => {
      canevas.blur()
    })
    expect(viseur()).toBeNull()
  })

  it('une touche tapée ailleurs ne pose rien', () => {
    touche('ArrowRight')
    const champ = document.createElement('input')
    conteneur.append(champ)
    act(() => {
      champ.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(poser).not.toHaveBeenCalled()
  })
})
