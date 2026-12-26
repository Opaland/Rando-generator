import { describe, expect, it } from 'vitest'
import {
  PLAFOND_DOLLARS_JOUR,
  aEcrire,
  entreeDeRefus,
  textesConserves,
  depenseDuJour,
  fichierPubliable,
  ajouterDepense,
  jsonStable,
  journalApresArret,
  lireJournal,
  nomDeFonctionValide,
  peutDepenser,
  texteAMontrer,
  type TexteDeNuit,
} from '../../src/core/textesDeNuit.ts'

const entree = (cle: string, faits: unknown, version = 1): TexteDeNuit => ({
  cle,
  faits,
  sources: ['© OpenStreetMap, ODbL'],
  texte: 'Un itinéraire de 12 km.',
  modele: 'm',
  cout: 0.01,
  date: '2026-12-07T03:00:00Z',
  version,
})

describe('jsonStable', () => {
  it("ne dépend pas de l'ordre des clés, à toute profondeur", () => {
    expect(jsonStable({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(
      jsonStable({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }),
    )
  })
  it("distingue l'ordre d'un tableau", () => {
    expect(jsonStable([1, 2])).not.toBe(jsonStable([2, 1]))
  })
})

describe('aEcrire', () => {
  const c = (cle: string, faits: unknown) => ({ cle, faits, sources: ['s'] })
  it("rend ce qui manque, ce dont les faits ont changé, et ce qu'une consigne plus récente remplace", () => {
    const existants = {
      a: entree('a', { km: 12 }, 2),
      b: entree('b', { km: 5 }, 2),
      c: entree('c', { km: 7 }, 1),
    }
    const r = aEcrire([c('a', { km: 12 }), c('b', { km: 6 }), c('c', { km: 7 }), c('d', { km: 1 })], existants, 2)
    expect(r.map((x) => x.cle)).toEqual(['b', 'c', 'd'])
  })
  it("ne réécrit pas un texte dont seuls l'ordre des clés des faits a changé", () => {
    const existants = { a: entree('a', { km: 12, d: 300 }) }
    expect(aEcrire([c('a', { d: 300, km: 12 })], existants, 1)).toEqual([])
  })
})

describe('le plafond en dollars du jour', () => {
  it('vaut 0,50 $ (décision de Cédric, 04/12)', () => {
    expect(PLAFOND_DOLLARS_JOUR).toBe(0.5)
  })
  it("repart de zéro le jour suivant, et cumule dans la journée", () => {
    const j = ajouterDepense(ajouterDepense({ jour: '2026-12-06', depense: 0.49 }, '2026-12-07', 0.1), '2026-12-07', 0.2)
    expect(depenseDuJour(j, '2026-12-07')).toBeCloseTo(0.3)
    expect(depenseDuJour(j, '2026-12-08')).toBe(0)
  })
  it("s'arrête dès que le plafond est atteint, pas avant", () => {
    expect(peutDepenser(0.4999)).toBe(true)
    expect(peutDepenser(0.5)).toBe(false)
  })
  it("tient un coût inconnu pour un plafond atteint jusqu'au lendemain", () => {
    const j = ajouterDepense({ jour: '2026-12-07', depense: 0.01 }, '2026-12-07', null)
    expect(peutDepenser(depenseDuJour(j, '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour(j, '2026-12-08'))).toBe(true)
  })
  it("tient un journal illisible pour un plafond atteint", () => {
    expect(peutDepenser(depenseDuJour({ jour: '2026-12-07', depense: 'x' }, '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour({ jour: 20261207, depense: 0 }, '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour('journal', '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour(null, '2026-12-07'))).toBe(true)
  })
})

describe('lireJournal', () => {
  it('un journal absent vaut zéro dépensé', () => {
    expect(depenseDuJour(lireJournal(null), '2026-12-07')).toBe(0)
  })
  it('un journal lisible rend sa dépense', () => {
    expect(depenseDuJour(lireJournal('{"jour":"2026-12-07","depense":0.2}'), '2026-12-07')).toBe(0.2)
  })
  it("un journal qui ne contient que null n'est pas un journal absent (revue du 07/12)", () => {
    expect(peutDepenser(depenseDuJour(lireJournal('null'), '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour(lireJournal('[]'), '2026-12-07'))).toBe(false)
  })
  it('un journal tronqué vaut un plafond atteint, pas zéro (relecture adverse de #794)', () => {
    expect(peutDepenser(depenseDuJour(lireJournal('{"jour":"2026-12-07","depense":0.4'), '2026-12-07'))).toBe(false)
  })
})

describe('journalApresArret', () => {
  it("date un journal illisible du jour : le lendemain repart, au lieu d'être bloqué pour toujours (revue du 07/12)", () => {
    const illisible = lireJournal('{"jour":')
    const apres = journalApresArret(illisible, '2026-12-07')
    expect(peutDepenser(depenseDuJour(apres, '2026-12-07'))).toBe(false)
    expect(peutDepenser(depenseDuJour(apres, '2026-12-08'))).toBe(true)
  })
  it('laisse intact un journal lisible', () => {
    const j = { jour: '2026-12-07', depense: 0.5 }
    expect(journalApresArret(j, '2026-12-07')).toBe(j)
  })
})

describe('fichierPubliable', () => {
  it("ne laisse passer qu'un fichier de textes nommé par une fonction (revue du 07/12)", () => {
    const tous = new Set(['gr-en-etapes', 'x', 'journal', 'a', 'A', 'a.json'])
    expect(fichierPubliable('gr-en-etapes.json', tous)).toBe(true)
    expect(fichierPubliable('x.html', tous)).toBe(false)
    expect(fichierPubliable('x.js', tous)).toBe(false)
    expect(fichierPubliable('journal.json', tous)).toBe(false)
    expect(fichierPubliable('.json', tous)).toBe(false)
    expect(fichierPubliable('a.json.html', tous)).toBe(false)
    expect(fichierPubliable('A.json', tous)).toBe(false)
  })

  it('refuse un nom bien formé que le registre ne déclare pas (#841)', () => {
    /*
      Mesuré par la revue globale du 12/12 : registre vide, un pirate.json
      partait sur le site. Trois commentaires disaient « nommé par une
      fonction déclarée » ; seule la forme du nom était vérifiée (§4bis).
    */
    expect(fichierPubliable('pirate.json', new Set())).toBe(false)
    expect(fichierPubliable('pirate.json', new Set(['gr-en-etapes']))).toBe(false)
  })
})

describe('nomDeFonctionValide', () => {
  it("n'accepte qu'un nom de fichier sans chemin", () => {
    expect(nomDeFonctionValide('gr-en-etapes')).toBe(true)
    expect(nomDeFonctionValide('../x')).toBe(false)
    expect(nomDeFonctionValide('')).toBe(false)
    expect(nomDeFonctionValide('A b')).toBe(false)
  })
  it('refuse le nom réservé au journal des dépenses', () => {
    expect(nomDeFonctionValide('journal')).toBe(false)
  })
})

describe('texteAMontrer', () => {
  it('montre un texte dont chaque nombre vient des faits calculés au moment de l’afficher', () => {
    expect(texteAMontrer(entree('a', { km: 12 }), 'a', { km: 12 })).toEqual({
      texte: 'Un itinéraire de 12 km.',
      sources: ['© OpenStreetMap, ODbL'],
    })
  })
  it("cache le texte d'un autre objet, même quand ses nombres coïncident (relecture adverse de #794)", () => {
    expect(texteAMontrer(entree('a', { km: 12 }), 'b', { km: 12 })).toBeNull()
  })
  it('cache un texte dont un nombre ne correspond plus aux faits du moment', () => {
    expect(texteAMontrer(entree('a', { km: 12 }), 'a', { km: 13 })).toBeNull()
  })
  it('cache un texte sans attribution de ses sources', () => {
    expect(texteAMontrer({ ...entree('a', { km: 12 }), sources: [] }, 'a', { km: 12 })).toBeNull()
    expect(texteAMontrer({ ...entree('a', { km: 12 }), sources: [' '] }, 'a', { km: 12 })).toBeNull()
  })
  it("cache ce qui n'a pas la forme d'une entrée", () => {
    expect(texteAMontrer(null, 'a', { km: 12 })).toBeNull()
    expect(texteAMontrer({ cle: 'a', texte: 12, sources: ['s'] }, 'a', { km: 12 })).toBeNull()
    expect(texteAMontrer({ cle: 'a', texte: 'ok', sources: 's' }, 'a', { km: 12 })).toBeNull()
  })
})

describe('entreeDeRefus', () => {
  const candidat = { cle: '7', faits: { km: 60 }, sources: ['© OpenStreetMap'] }

  it('un texte refusé est mémorisé : il n’est pas repayé tant que rien ne change', () => {
    const entree = entreeDeRefus(candidat, { modele: 'm', cout: 0.03, date: '2026-12-25', version: 1 })
    expect(aEcrire([candidat], { '7': entree }, 1)).toEqual([])
    expect(aEcrire([candidat], { '7': entree }, 2)).toHaveLength(1)
    expect(aEcrire([{ ...candidat, faits: { km: 61 } }], { '7': entree }, 1)).toHaveLength(1)
  })

  it('et il ne se montre jamais', () => {
    const entree = entreeDeRefus(candidat, { modele: 'm', cout: 0.03, date: '2026-12-25', version: 1 })
    expect(texteAMontrer(entree, '7', candidat.faits)).toBeNull()
  })
})

describe('textesConserves', () => {
  const entree = (cle: string) => entreeDeRefus({ cle, faits: {}, sources: ['x'] }, { modele: 'm', cout: 0, date: 'd', version: 1 })
  const existants = { '1': entree('1'), '2': entree('2'), '3': entree('3') }
  const candidats = [{ cle: '1', faits: {}, sources: ['x'] }]

  // Une panne sur une relation parmi quatre effaçait son texte publié, repayé
  // la nuit suivante.
  it('garde le texte d’un objet déclaré mais non calculé cette nuit', () => {
    expect(Object.keys(textesConserves(candidats, existants, ['1', '2']))).toEqual(['1', '2'])
  })

  it('laisse partir un objet retiré de la liste', () => {
    expect(textesConserves(candidats, existants, ['1', '2'])).not.toHaveProperty('3')
  })

  it('sans liste déclarée, ne garde que les candidats', () => {
    expect(Object.keys(textesConserves(candidats, existants))).toEqual(['1'])
  })
})
