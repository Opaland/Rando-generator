import { describe, it, expect } from 'vitest'
import type { Network } from '../../src/core/types.ts'
import {
  BALISES,
  HAUTEUR_BALISE,
  LARGEUR_BALISE,
} from '../../src/lib/balisesDeReseau.ts'
import {
  NETWORK_BADGES,
  NETWORK_COLOR_VARS,
  NETWORK_COLORS,
} from '../../src/lib/networkDisplay.ts'

/**
 * Un réseau se reconnaît à la **forme** de sa balise, la teinte la confirme
 * (#1095).
 *
 * Ce fichier gardait les sept classes de couleur que cinq feuilles
 * recopiaient chacune ; deux en avaient oublié deux, et l'étiquette s'y
 * peignait en blanc sur blanc (#422). Un seul composant les remplace, et
 * `Record<Network, …>` fait tenir au compilateur qu'aucun réseau ne manque.
 * Reste ce qu'il ne voit pas : un dessin vide, deux dessins qu'on confondrait.
 */

const RESEAUX = Object.keys(NETWORK_BADGES) as Network[]
const PAS = 0.5

function luminance(hex: string): number {
  const [r = 0, v = 0, b = 0] = [1, 3, 5].map((i) => {
    const s = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}

/** La couleur que la carte donne à ce jeton. */
function valeur(jeton: string): string {
  const reseau = RESEAUX.find((r) => NETWORK_COLOR_VARS[r] === jeton)
  if (!reseau) throw new Error(`${jeton} n'est pas une couleur de réseau`)
  return NETWORK_COLORS[reseau]
}

/** La balise en noir et blanc, point par point. */
function enGris(reseau: Network): number[] {
  const points: number[] = []
  for (let y = PAS / 2; y < HAUTEUR_BALISE; y += PAS) {
    for (let x = PAS / 2; x < LARGEUR_BALISE; x += PAS) {
      const dessus = BALISES[reseau].filter(
        (a) => x >= a.x && x < a.x + a.l && y >= a.y && y < a.y + a.h,
      )
      const dernier = dessus[dessus.length - 1]
      points.push(dernier ? luminance(valeur(dernier.jeton)) : 1)
    }
  }
  return points
}

const contraste = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

describe('chaque réseau a sa balise', () => {
  it.each(RESEAUX)('%s : un dessin, dans son cadre', (reseau) => {
    expect(BALISES[reseau].length).toBeGreaterThan(0)
    for (const { x, y, l, h } of BALISES[reseau]) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0)
      expect(x + l).toBeLessThanOrEqual(LARGEUR_BALISE)
      expect(y + h).toBeLessThanOrEqual(HAUTEUR_BALISE)
    }
  })

  /*
    La couleur du réseau est celle que la carte trace, sauf pour le GR de
    Pays : la carte le trace en orange, pour qu'il se distingue des deux
    autres sous un trait fin, et le terrain le peint en jaune et rouge.
  */
  it.each(RESEAUX.filter((r) => r !== 'GRP'))('%s : la couleur de la carte y est', (reseau) => {
    expect(BALISES[reseau].map((a) => a.jeton)).toContain(NETWORK_COLOR_VARS[reseau])
  })

  it('un GR de Pays est jaune sur rouge', () => {
    const [haut, bas] = BALISES.GRP
    expect(haut).toMatchObject({ y: 0, jeton: NETWORK_COLOR_VARS.PR })
    expect(bas).toMatchObject({ y: 7, jeton: NETWORK_COLOR_VARS.GR })
  })
})

describe('deux balises se distinguent sans la couleur', () => {
  const paires = RESEAUX.flatMap((a, i) => RESEAUX.slice(i + 1).map((b) => [a, b] as const))

  /*
    Un dixième de la surface, où les deux gris diffèrent d'un contraste de
    2:1 : les deux nombres sont tranchés au jugement (§2), faute d'étude sur
    des dessins de vingt pixels. Ils refusent deux dessins identiques, ou
    qu'un détail seul séparerait.
  */
  it.each(paires)('%s et %s', (a, b) => {
    const [ga, gb] = [enGris(a), enGris(b)]
    const differents = ga.filter((g, i) => contraste(g, gb[i] ?? g) >= 2).length
    expect(differents / ga.length).toBeGreaterThanOrEqual(0.1)
  })
})
