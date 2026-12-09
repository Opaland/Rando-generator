// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { parTestId, rendreLeFocusA, rendreLeFocusAuDepart } from '../../src/lib/focusSuivant.ts'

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

  it("ne vole pas le focus quand le bouton de départ n'a jamais été perdu (relecture adverse de #752)", async () => {
    document.body.insertAdjacentHTML('beforeend', '<button data-testid="zone-a">A</button><div id="carte"></div>')
    const a = document.querySelector<HTMLElement>('[data-testid="zone-a"]')
    a?.focus()
    rendreLeFocusA(parTestId('zone-a'))
    await new Promise((r) => setTimeout(r, 20))
    a?.blur() // un clic dans le vide : BODY, de la main de la personne
    const carte = document.getElementById('carte')
    if (carte) carte.style.opacity = '0.5' // la carte change un style
    await new Promise((r) => setTimeout(r, 30))
    expect(document.activeElement).toBe(document.body)
  })

  it('rendreLeFocusAuDepart rend le focus au bouton activé, une fois retiré puis remis', async () => {
    document.body.insertAdjacentHTML('beforeend', '<div id="boite"><button id="b">b</button></div>')
    document.getElementById('b')?.focus()
    rendreLeFocusAuDepart()
    const boite = document.getElementById('boite') as HTMLElement
    const b = document.getElementById('b') as HTMLElement
    b.remove()
    await new Promise((r) => setTimeout(r, 20))
    boite.append(b)
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('b')
    })
  })

  it('ne prend pas le focus à qui l’a déjà déplacé', async () => {
    rendreLeFocusA(parId('cible'))
    document.getElementById('ailleurs')?.focus()
    document.body.insertAdjacentHTML('beforeend', '<button id="cible">c</button>')
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement?.id).toBe('ailleurs')
  })
})
