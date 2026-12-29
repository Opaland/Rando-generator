// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { AvisDInterruption } from '../../src/components/AvisDInterruption.tsx'
import type { EtatSortie } from '../../src/store/enregistrementSlice.ts'
import { useAppStore } from '../../src/store/appStore.ts'

/** #1000 — ce qu'est devenue la sortie d'avant se dit, et ne se contredit pas. */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let racine: Root | null = null
function peindre(issue: EtatSortie['sortieInterrompue']) {
  useAppStore.setState({ sortieInterrompue: issue })
  const hote = document.createElement('div')
  racine = createRoot(hote)
  act(() => racine?.render(createElement(AvisDInterruption)))
  return hote.querySelector('[data-testid="sortie-interrompue"]')
}
afterEach(() => {
  act(() => racine?.unmount())
  useAppStore.setState({ sortieInterrompue: null })
})

describe('AvisDInterruption', () => {
  it('annonce sans alarmer une sortie rangée', () => {
    const p = peindre('rangee')
    expect(p?.getAttribute('role')).toBe('status')
    expect(p?.textContent).toContain('rangée avec les autres')
  })
  it('alerte quand elle n’existe plus qu’en mémoire, et dit quoi faire', () => {
    const p = peindre('non-ecrite')
    expect(p?.getAttribute('role')).toBe('alert')
    expect(p?.textContent).toMatch(/Exportez-la en GPX/)
  })
  it('dit qu’elle n’a pas pu être relue, sans conseiller un export impossible (#1012)', () => {
    const p = peindre('illisible')
    expect(p?.getAttribute('role')).toBe('alert')
    expect(p?.textContent).toContain('n’a pas pu être relue')
    expect(p?.textContent).not.toContain('GPX')
  })
  it('se tait le reste du temps', () => {
    expect(peindre(null)).toBeNull()
  })
})
