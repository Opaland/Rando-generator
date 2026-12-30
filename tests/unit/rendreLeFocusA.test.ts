// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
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

/*
  Chaque garde observe le document jusqu'à ce que le focus parte ailleurs, ou
  sept minutes. Laissées en vie, celles d'un test réagissaient aux mutations du
  suivant (#822). Donner le focus à une commande neuve les arrête toutes, et
  le compte le vérifie : une garde qui ne s'arrêterait plus se verrait ici.
*/
let enVie = 0
class ObservateurCompte extends MutationObserver {
  override observe(...args: Parameters<MutationObserver['observe']>) {
    enVie += 1
    super.observe(...args)
  }
  override disconnect() {
    enVie -= 1
    super.disconnect()
  }
}
beforeEach(() => {
  enVie = 0
  vi.stubGlobal('MutationObserver', ObservateurCompte)
})

afterEach(async () => {
  document.body.insertAdjacentHTML('beforeend', '<button id="fin-du-test">fin</button>')
  document.getElementById('fin-du-test')?.focus()
  document.body.insertAdjacentHTML('beforeend', '<i></i>')
  await vi.waitFor(() => {
    expect(enVie, 'gardes de focus encore en vie').toBe(0)
  })
  vi.unstubAllGlobals()
})

const parId = (id: string) => () => document.getElementById(id)

describe('rendreLeFocusA', () => {
  it('un nouveau geste arrête la garde du précédent, qui ne reprend plus le focus', async () => {
    document.body.insertAdjacentHTML('beforeend', '<button id="pause">p</button><button id="poignee">h</button>')
    rendreLeFocusA(parId('pause'), parId('poignee'))
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('pause')
    })
    // « Pause » activé : son propre geste vise « Reprendre », pas la poignée.
    rendreLeFocusA(parId('reprendre'))
    document.getElementById('pause')?.remove()
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement).toBe(document.body)
    document.body.insertAdjacentHTML('beforeend', '<button id="reprendre">r</button>')
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('reprendre')
    })
  })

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

  it("ne reprend pas un focus que la personne a posé sur BODY, même si le départ est désactivé ensuite (revue du 09/12)", async () => {
    document.body.insertAdjacentHTML('beforeend', '<input id="champ" /><button id="cible">c</button>')
    const champ = document.getElementById('champ') as HTMLInputElement
    champ.focus()
    rendreLeFocusA(parId('champ'))
    await Promise.resolve()
    champ.blur() // la personne quitte le champ
    document.body.insertAdjacentHTML('beforeend', '<i></i>') // une mutation quelconque
    await new Promise((r) => setTimeout(r, 10))
    champ.disabled = true // un chargement, plus tard
    await new Promise((r) => setTimeout(r, 10))
    champ.disabled = false
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement).toBe(document.body)
  })

  it('un focus posé sur un SVG (le profil) est un focus déplacé, pas perdu (revue du 09/12)', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button id="zone">z</button><svg id="profil" tabindex="0"></svg><button id="cible">c</button>',
    )
    const zone = document.getElementById('zone') as HTMLButtonElement
    zone.focus()
    rendreLeFocusA(parId('cible'))
    await Promise.resolve()
    ;(document.getElementById('profil') as unknown as SVGElement).focus()
    zone.remove()
    await new Promise((r) => setTimeout(r, 20))
    expect(document.activeElement?.id).toBe('profil')
  })

  it('rendreLeFocusAuDepart retrouve une commande remontée sous le même data-testid (revue du 09/12)', async () => {
    document.body.insertAdjacentHTML('beforeend', '<p id="meta"><button data-testid="zone-refresh">r</button></p>')
    ;(document.querySelector('[data-testid="zone-refresh"]') as HTMLElement).focus()
    rendreLeFocusAuDepart()
    const meta = document.getElementById('meta') as HTMLElement
    meta.innerHTML = ''
    await new Promise((r) => setTimeout(r, 10))
    meta.innerHTML = '<button data-testid="zone-refresh">r</button>'
    await vi.waitFor(() => {
      expect(document.activeElement?.getAttribute('data-testid')).toBe('zone-refresh')
    })
  })

  it('rendreLeFocusAuDepart passe au repli quand la commande ne revient pas (revue du 09/12)', async () => {
    document.body.insertAdjacentHTML('beforeend', '<ul><li><button id="suggestion">s</button></li></ul><input id="lieu" />')
    const suggestion = document.getElementById('suggestion') as HTMLElement
    suggestion.focus()
    rendreLeFocusAuDepart(parId('lieu'))
    suggestion.remove()
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('lieu')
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
