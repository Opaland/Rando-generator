import { afterEach, describe, expect, it } from 'vitest'
import {
  FILTRES_DE_DEPART,
  filtresPoses,
  lancerLaQuestion,
  palierDEau,
  reinitialiserLesFiltres,
  reprendreLaMain,
  unFiltreEstActif,
  useFiltresDeSortie,
} from '../../src/store/filtresDeSortie.ts'

/**
 * Ce que « Trouver une sortie » demande, lu par deux composants depuis #760 :
 * le panneau, qui l'annonce, et la liste, qui filtre.
 */
const etat = () => useFiltresDeSortie.getState()
const actif = () => unFiltreEstActif(filtresPoses(etat()), palierDEau(etat().detourEau, true))

afterEach(() => {
  useFiltresDeSortie.setState({ ...FILTRES_DE_DEPART })
})

describe('filtresPoses', () => {
  it('ne pose rien au départ', () => {
    expect(actif()).toBe(false)
  })

  it.each([
    ['longueurIndex', 1],
    ['longueurIndex', 4],
    ['dureeIndex', 1],
    ['deniveleIndex', 1],
    ['proximiteIndex', 1],
    ['shape', 'loop'],
    ['sol', 'roulant'],
    ['detourEau', 250],
  ] as const)('%s à %s suffit à dire « filtres actifs »', (cle, valeur) => {
    useFiltresDeSortie.setState({ [cle]: valeur })
    expect(actif()).toBe(true)
  })

  it('ne compte pas un détour d’eau quand aucun point n’est chargé', () => {
    expect(palierDEau(250, false)).toBeNull()
    expect(palierDEau(250, true)).toBe(250)
  })

  it('laisse la phrase l’emporter sur le palier, puis rend la main', () => {
    useFiltresDeSortie.setState({ longueurIndex: 1, dureeIndex: 2 })
    lancerLaQuestion('une boucle de moins de 12 km')
    expect(filtresPoses(etat())).toMatchObject({ maxKm: 12, maxMinutes: 120, shape: 'loop' })
    reprendreLaMain('longueur')
    expect(filtresPoses(etat())).toMatchObject({ maxKm: 5, maxMinutes: 120 })
  })
})

describe('lancerLaQuestion, à moitié comprise', () => {
  it('pose ce qu’elle comprend, et rend le reste', () => {
    lancerLaQuestion('une boucle avec un xylophone')
    expect(etat()).toMatchObject({ shape: 'loop', depuisQuestion: null })
    expect(etat().compris).not.toEqual([])
    expect(etat().incompris).toContain('xylophone')
  })
})

describe('reprendreLaMain, quand la question tient deux champs', () => {
  it('ne rend que le champ touché, et la question garde l’autre', () => {
    lancerLaQuestion('moins de 12 km et moins de 3 heures')
    expect(filtresPoses(etat())).toMatchObject({ maxKm: 12, maxMinutes: 180 })
    reprendreLaMain('longueur')
    expect(filtresPoses(etat())).toMatchObject({ maxKm: null, maxMinutes: 180 })
    reprendreLaMain('duree')
    expect(etat().depuisQuestion).toBeNull()
    // Plus rien à rendre : un second geste ne lève pas.
    reprendreLaMain('duree')
    expect(etat().depuisQuestion).toBeNull()
  })
})

describe('lancerLaQuestion, sans rien comprendre', () => {
  it('retire ce que la question d’avant avait posé, et rend les mots incompris', () => {
    lancerLaQuestion('moins de 12 km')
    expect(filtresPoses(etat()).maxKm).toBe(12)
    expect(etat().compris).not.toEqual([])
    lancerLaQuestion('xylophone')
    expect(filtresPoses(etat())).toEqual(filtresPoses(FILTRES_DE_DEPART))
    expect(etat().compris).toEqual([])
    expect(etat().incompris).toContain('xylophone')
  })

  it('laisse les choix faits à la main', () => {
    useFiltresDeSortie.setState({ shape: 'loop', sol: 'roulant' })
    lancerLaQuestion('xylophone')
    expect(etat()).toMatchObject({ shape: 'loop', sol: 'roulant' })
  })
})

describe('reinitialiserLesFiltres', () => {
  it('garde le tri et le filtre par nom, qui ne sont pas des critères', () => {
    useFiltresDeSortie.setState({ query: 'crêtes', sortKey: 'name', dureeIndex: 2, question: 'x' })
    reinitialiserLesFiltres()
    expect(etat()).toEqual({ ...FILTRES_DE_DEPART, query: 'crêtes', sortKey: 'name' })
  })
})
