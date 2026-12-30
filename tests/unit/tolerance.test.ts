import { describe, it, expect } from 'vitest'
import {
  NIVEAUX_TOLERANCE,
  niveauDesMetres,
  TOLERANCE_MAX,
  TOLERANCE_MIN,
} from '../../src/core/tolerance.ts'

/**
 * Issue #174 — « Précision de suivi GPS en mètres » était un curseur que
 * personne ne sait régler.
 *
 * Ce que ces tests protègent avant tout : les trois crans ne sont pas trois
 * nombres nouveaux. Ce sont le minimum, le défaut et le maximum que le
 * produit livre déjà. Les remplacer par des valeurs choisies au jugé
 * rendrait l'arbitraire invisible au lieu de le réduire.
 */
describe('niveaux de tolérance', () => {
  const metresDe = (id: string) => NIVEAUX_TOLERANCE.find((n) => n.id === id)?.metres

  it('n’invente aucune valeur : les trois crans sont ceux déjà en place', () => {
    expect(metresDe('precis')).toBe(TOLERANCE_MIN)
    expect(metresDe('souple')).toBe(TOLERANCE_MAX)
    // Le défaut historique du produit, ni arrondi ni déplacé.
    expect(metresDe('normal')).toBe(50)
  })

  it('propose exactement trois choix, dans l’ordre du plus exigeant', () => {
    expect(NIVEAUX_TOLERANCE.map((n) => n.id)).toEqual([
      'precis',
      'normal',
      'souple',
    ])
    const metres = NIVEAUX_TOLERANCE.map((n) => n.metres)
    expect([...metres].sort((a, b) => a - b)).toEqual(metres)
  })

  it('dit ce que chaque choix change, en termes de terrain', () => {
    for (const niveau of NIVEAUX_TOLERANCE) {
      expect(niveau.libelle.length).toBeGreaterThan(0)
      // Une phrase, pas une étiquette : « Précis » seul n'apprend rien.
      expect(niveau.explication.length).toBeGreaterThan(30)
    }
  })

  it('retrouve le niveau depuis une valeur en mètres', () => {
    expect(niveauDesMetres(TOLERANCE_MIN)).toBe('precis')
    expect(niveauDesMetres(50)).toBe('normal')
    expect(niveauDesMetres(TOLERANCE_MAX)).toBe('souple')
  })

  it('ne déguise pas une valeur intermédiaire en cran nommé', () => {
    // Une sauvegarde d'avant l'issue #174, ou un réglage fin fait au curseur,
    // vaut 37 m. L'afficher comme « Précis » mentirait sur ce qui est réglé.
    expect(niveauDesMetres(37)).toBeNull()
    expect(niveauDesMetres(75)).toBeNull()
    expect(niveauDesMetres(0)).toBeNull()
  })

  it('couvre tous les niveaux déclarés', () => {
    for (const { id, metres } of NIVEAUX_TOLERANCE) {
      expect(niveauDesMetres(metres)).toBe(id)
    }
  })
})
