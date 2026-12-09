// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { rendreLeFocusA } from '../../src/lib/focusSuivant.ts'

/**
 * Issue #752 (audit du 02/12, A6) — après une activation au clavier qui
 * retire ou désactive le bouton activé, le focus retombait sur `BODY` : zone
 * chargée, guide fermé ou rouvert, mode tracé quitté. Il va maintenant à une
 * cible nommée, dès qu'elle est dans le document et activable.
 */
beforeEach(() => {
  document.body.innerHTML = '<button id="ailleurs">ailleurs</button>'
  ;(document.activeElement as HTMLElement | null)?.blur()
})

const parId = (id: string) => () => document.getElementById(id)

describe('rendreLeFocusA', () => {
  it('focalise une cible déjà présente', async () => {
    document.body.insertAdjacentHTML('beforeend', '<button id="cible">c</button>')
    rendreLeFocusA(parId('cible'))
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('cible')
    })
  })

  it('attend une cible qui apparaît après coup', async () => {
    rendreLeFocusA(parId('cible'))
    document.body.insertAdjacentHTML('beforeend', '<button id="cible">c</button>')
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('cible')
    })
  })

  it('attend qu’une cible désactivée soit réactivée (la zone qui charge)', async () => {
    document.body.insertAdjacentHTML('beforeend', '<button id="cible" disabled>c</button>')
    rendreLeFocusA(parId('cible'))
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement).toBe(document.body)
    document.getElementById('cible')?.removeAttribute('disabled')
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('cible')
    })
  })

  // Le bouton de départ qui est lui-même la cible (la zone), et la cible qui
  // refuse le focus (feuille repliée) ne se testent pas ici : jsdom garde le
  // focus sur un bouton désactivé et laisse focaliser un élément caché — un
  // test y serait vert pour rien (§1bis). `tests/e2e/focus-rendu.spec.ts` les
  // garde dans Chromium.

  it('ne prend pas le focus à qui l’a déjà déplacé', async () => {
    rendreLeFocusA(parId('cible'))
    document.getElementById('ailleurs')?.focus()
    document.body.insertAdjacentHTML('beforeend', '<button id="cible">c</button>')
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement?.id).toBe('ailleurs')
  })
})
