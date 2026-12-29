import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ATTRIBUTION, IGN_TILES, baseStyle } from '../../src/components/map/style.ts'

/**
 * La légende dit « parcouru » et « restant » avec deux témoins. Jusqu'au
 * 26/12, le premier était rouge et le second gris — alors que la carte
 * peint les deux **à la couleur du réseau**, et ne les distingue que par
 * l'épaisseur et l'opacité. En démonstration, les boucles sont bleu
 * pétrole : la légende annonçait un rouge qui n'était peint nulle part
 * (parcours d'Inès).
 *
 * Un témoin de légende est une affirmation (§4bis), et celle-ci vit dans un
 * CSS que le style de la carte n'importe pas : deux écritures de la même
 * règle (§4ter). Ce test tient leur accord.
 */
const css = readFileSync('src/components/MapLegend.module.css', 'utf8')

function regle(selecteur: string): Record<string, string> {
  // La règle propre au témoin, pas celle qu'il partage (« .a,\n.b { »).
  const corps = new RegExp(`(?<!,\\s)\\.${selecteur}\\s*\\{([^}]*)\\}`).exec(css)?.[1]
  if (corps === undefined) throw new Error(`règle .${selecteur} introuvable`)
  return Object.fromEntries(
    corps
      .split(';')
      .map((ligne) => ligne.split(':').map((part) => part.trim()))
      .filter((paire): paire is [string, string] => paire.length === 2 && paire[0] !== ''),
  )
}

function peinture(couche: string): { largeur: unknown; opacite: unknown } {
  const trouvee = baseStyle(IGN_TILES, ATTRIBUTION).layers.find((l) => l.id === couche)
  if (!trouvee || trouvee.type !== 'line') throw new Error(`couche ${couche} introuvable`)
  return {
    largeur: trouvee.paint?.['line-width'],
    opacite: trouvee.paint?.['line-opacity'],
  }
}

describe('les témoins « parcouru » et « restant » de la légende', () => {
  it.each([
    ['lineDone', 'trails-done'],
    ['lineTodo', 'trails-base'],
  ])('.%s a l’épaisseur et l’opacité de la couche %s', (selecteur, couche) => {
    const temoin = regle(selecteur)
    const peint = peinture(couche)
    expect(temoin.height).toBe(`${String(peint.largeur)}px`)
    expect(Number(temoin.opacity)).toBe(peint.opacite)
  })

  it('le restant est appuyé sans combler les tirets du déclaré (#675)', () => {
    const largeur = (couche: string) => Number(peinture(couche).largeur)
    for (const couche of ['trails-base', 'trails-base-grp']) {
      // À 0,45, le fond gris du Département le dominait.
      expect(peinture(couche).opacite).toBeGreaterThanOrEqual(0.65)
      // Posé sous les tirets : à leur largeur, il en remplirait les trous.
      expect(largeur(couche)).toBeLessThan(largeur('trails-declares'))
    }
  })

  it('les barres d’un tronçon fermé ont le motif de la carte (#1103)', () => {
    const couche = baseStyle(IGN_TILES, ATTRIBUTION).layers.find((l) => l.id === 'trails-fermes')
    if (couche?.type !== 'line') throw new Error('couche trails-fermes introuvable')
    // La largeur de près, dernier palier de l'expression de zoom.
    const largeur = Number((couche.paint?.['line-width'] as unknown[]).at(-1))
    const [barre, vide] = couche.paint?.['line-dasharray'] as [number, number]
    const px = (n: number) => `${String(Number((n * largeur).toFixed(2)))}px`
    expect(regle('barres').height).toBe(`${String(largeur)}px`)
    expect(regle('barres').background).toContain(`0 ${px(barre)}, transparent ${px(barre)} ${px(barre + vide)}`)
  })

  it('les barres passent au-dessus du parcouru et de la sélection', () => {
    const ordre = baseStyle(IGN_TILES, ATTRIBUTION).layers.map((l) => l.id)
    for (const dessous of ['trails-base', 'trails-done', 'trails-done-grp', 'trails-selected']) {
      expect(ordre.indexOf('trails-fermes')).toBeGreaterThan(ordre.indexOf(dessous))
    }
  })

  it('les deux ont la même teinte : sur la carte, ce n’est pas la couleur qui les sépare', () => {
    expect(regle('lineDone').background).toBe(regle('lineTodo').background)
    expect(regle('lineDone').background).not.toContain('rouge')
  })
})
