import { describe, it, expect } from 'vitest'
import { PLAFOND_CI, FLUX_A_CLE, depasse, passagesDuJour, type Passage } from '../../scripts/budget/plafond.ts'

/** Tous les flux du dépôt, lus tels quels : la liste se lit, elle ne se recopie pas (§4ter). */
const TOUS = import.meta.glob<string>('../../.github/workflows/*.{yml,yaml}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/*
  #724 — le plafond de la clé du dépôt (Cédric, 02/12 : 10 passages par
  jour), vérifié dans un job **sans** la clé, avant celui qui l'a.
*/
const JOUR = '2026-12-03'
const p = (id: number, champs: Partial<Passage> = {}): Passage => ({
  id,
  head_branch: 'main',
  path: '.github/workflows/revue-claude.yml',
  created_at: `${JOUR}T08:00:00Z`,
  conclusion: 'success',
  ...champs,
})

describe('passagesDuJour', () => {
  it('compte les passages du jour des flux à clé, sauf celui en cours', () => {
    const liste = [p(1), p(2, { path: '.github/workflows/claude-reel.yml' }), p(3)]
    expect(passagesDuJour(liste, JOUR, 3)).toBe(2)
  })

  it('ne compte ni les autres flux, ni la veille, ni un passage annulé ou sauté', () => {
    const liste = [
      p(1, { path: '.github/workflows/ci.yml' }),
      p(2, { created_at: '2026-12-02T23:59:59Z' }),
      p(3, { conclusion: 'cancelled' }),
      p(4, { conclusion: 'skipped' }),
    ]
    expect(passagesDuJour(liste, JOUR, 99)).toBe(0)
  })

  /*
    Relecture adverse de #724 : un passage lancé depuis une branche est
    sauté par la garde `main` de chaque job, et ne coûte rien — mais sa
    conclusion n'est pas forcément « skipped ». Et l'API peut suffixer le
    chemin d'une référence.
  */
  it('ne compte que les passages sur main, et lit le chemin sans sa référence', () => {
    // Chacun seul : ensemble, un compte en trop et un en moins se
    // compenseraient, et le test passerait sans rien garder (§1bis).
    expect(passagesDuJour([p(1, { head_branch: 'correctif/x' })], JOUR, 99)).toBe(0)
    expect(passagesDuJour([p(2, { path: '.github/workflows/claude-reel.yml@refs/heads/main' })], JOUR, 99)).toBe(1)
  })

  /*
    Revue de passage du 03/12 : « Relancer les jobs échoués » relance le
    job à clé sans relancer le job `plafond` réussi, et garde le même
    identifiant de passage. Chaque tentative appelle Claude : chacune
    compte, celles du passage en cours comprises.
  */
  it('compte chaque tentative d’un passage relancé', () => {
    expect(passagesDuJour([p(1, { run_attempt: 4 }), p(2)], JOUR, 99)).toBe(5)
    expect(passagesDuJour([p(1, { run_attempt: 3 })], JOUR, 1, 3)).toBe(2)
  })

  it('compte un passage en cours ou en échec : il a pu appeler Claude', () => {
    expect(passagesDuJour([p(1, { conclusion: null }), p(2, { conclusion: 'failure' })], JOUR, 99)).toBe(2)
  })
})

describe('depasse', () => {
  it('refuse le onzième passage du jour', () => {
    expect(PLAFOND_CI).toBe(10)
    expect(depasse(9)).toBe(false)
    expect(depasse(10)).toBe(true)
  })
})

/*
  Le plafond ne garde que s'il est vérifié **avant** chaque job qui reçoit
  la clé : un flux à clé sans le job `plafond`, ou un job à clé qui ne
  l'attend pas, passerait outre.
*/
describe('chaque flux à clé passe par le plafond', () => {
  const aCle = Object.entries(TOUS)
    .filter(([, texte]) => texte.includes('secrets.ANTHROPIC_API_KEY'))
    .map(([chemin, texte]) => [chemin.replace('../../', ''), texte] as const)

  /*
    Relecture adverse de #724 : la liste comparée était écrite à la main.
    Un troisième flux qui recevrait la clé n'aurait été ni compté ni gardé.
  */
  it('FLUX_A_CLE est exactement la liste des flux qui reçoivent la clé', () => {
    expect(aCle.map(([c]) => c).sort()).toEqual([...FLUX_A_CLE].sort())
  })

  for (const [chemin, texte] of aCle) {
    it(`${chemin} : un job plafond, sans clé, que le job à clé attend`, () => {
      expect(texte).toMatch(/^ {2}plafond:\s*$/m)
      expect(texte).toMatch(/node scripts\/budget\/plafond-ci\.mjs/)
      const jobs = texte.split(/^ {2}(?=[\w-]+:\s*$)/m).slice(1)
      const plafond = jobs.find((j) => j.startsWith('plafond:')) ?? ''
      expect(plafond).not.toContain('ANTHROPIC_API_KEY')
      for (const job of jobs.filter((j) => j.includes('secrets.ANTHROPIC_API_KEY'))) {
        expect(job).toMatch(/^ {4}needs: \[?[^\n]*\bplafond\b/m)
        // Et dans le job même, avant l'étape qui reçoit la clé : une relance
        // des jobs échoués ne repasse pas par le job `plafond`.
        const verif = job.indexOf('plafond-ci.mjs')
        expect(verif, 'le job à clé ne vérifie pas le plafond lui-même').toBeGreaterThan(-1)
        expect(verif).toBeLessThan(job.indexOf('secrets.ANTHROPIC_API_KEY'))
      }
    })
  }
})
