import { describe, it, expect } from 'vitest'
import socle from '../../src/index.css?raw'

/**
 * Trois rangs de titre (#730), posés au socle et nulle part ailleurs.
 *
 * L'audit du 02/12 comptait douze styles, dont trois pour un même « titre de
 * section ». Théo lit la hiérarchie à la taille : si elle varie d'un panneau
 * à l'autre, elle ne dit plus rien.
 *
 *  - `titre-1` : le nom de ce qu'on regarde (une fiche, le guide, À propos) ;
 *  - `titre-2` : une section du panneau ;
 *  - `titre-3` : une rubrique dans une section, une légende de réglage.
 *
 * Deux règles : chaque titre nomme son rang, et sa classe locale ne redit
 * pas ce que le rang dit. La seconde regarde la structure et non le rendu,
 * pour la même raison que `boutons.test.ts` — à spécificité égale, c'est
 * l'ordre des feuilles qui trancherait.
 */
const composants: Record<string, string> = import.meta.glob('../../src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const feuilles: Record<string, string> = import.meta.glob('../../src/**/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** « fichier balise » → pourquoi ce titre n'a pas de rang. */
const SANS_RANG: Readonly<Record<string, string>> = {
  'App.tsx h1': 'la marque, dans l’en-tête : un logotype, pas un titre de contenu',
  'AuVillage.tsx summary': 'une ligne de liste qu’on déplie, au corps du texte (#285)',
  'RedactionClaude.tsx summary': 'dépli dans une phrase, au corps du texte',
  'QuestionsClaude.tsx summary': 'dépli dans une phrase, au corps du texte',
  'GuideDeSortie.tsx summary': 'dépli dans une phrase, au corps du texte',
  'VenirDeStrava.tsx summary': 'dépli sous la phrase d’import, à sa taille',
}

/** Ce que le rang dit, et que la feuille locale n'a donc plus à dire. */
const DIT_PAR_LE_RANG = [
  'font',
  'font-family',
  'font-size',
  'font-weight',
  'letter-spacing',
  'line-height',
  'text-transform',
  'color',
]

const sansCommentaires = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

interface Titre {
  cle: string
  rangs: string[]
  locales: string[]
  feuille: string | null
}

function titres(): Titre[] {
  const trouves: Titre[] = []
  for (const [chemin, source] of Object.entries(composants)) {
    const fichier = chemin.split('/').at(-1) ?? chemin
    const feuille = /import styles from '\.\/([A-Za-z]+\.module\.css)'/.exec(source)?.[1] ?? null
    for (const [, balise = '', attributs = ''] of source.matchAll(
      /<(h[1-6]|summary|legend)\b((?:[^>]|=>)*)>/g,
    )) {
      // Le dépli d'une section porte son titre à l'intérieur, dans un `h2`.
      if (/\bacc-summary\b/.test(attributs)) continue
      trouves.push({
        cle: `${fichier} ${balise}`,
        rangs: attributs.match(/\btitre-[123]\b/g) ?? [],
        locales: [...attributs.matchAll(/styles\.([A-Za-z]+)/g)].map(([, nom = '']) => nom),
        feuille,
      })
    }
  }
  return trouves
}

describe('les titres du système visuel', () => {
  it('le socle pose trois rangs, de tailles décroissantes et sans capitales', () => {
    // Toutes les règles du rang : la troisième partage la sienne avec les autres.
    const corps = [1, 2, 3].map((n) =>
      [
        ...sansCommentaires(socle).matchAll(
          new RegExp(`\\.titre-${String(n)}\\s*\\{([^}]*)\\}`, 'g'),
        ),
      ]
        .map((m) => m[1] ?? '')
        .join(),
    )
    expect(corps.map((c) => /font-size:\s*var\((--[a-z0-9-]+)\)/.exec(c)?.[1])).toEqual([
      '--texte-titre-1',
      '--texte-titre-2',
      '--texte-mention',
    ])
    expect(corps.join()).not.toContain('uppercase')
  })

  it('chaque titre nomme son rang, un seul', () => {
    const lus = titres()
    // Sans ce plancher, le test passerait en ne lisant rien.
    expect(lus.length).toBeGreaterThan(35)
    const fautes = lus
      .filter((t) => !(t.cle in SANS_RANG) && t.rangs.length !== 1)
      .map((t) => `${t.cle} → ${JSON.stringify(t.rangs)}`)
    expect(fautes).toEqual([])
  })

  it('aucune exemption n’est morte', () => {
    const lus = titres()
    const mortes = Object.keys(SANS_RANG).filter(
      (cle) => !lus.some((t) => t.cle === cle && t.rangs.length === 0),
    )
    expect(mortes).toEqual([])
  })

  it('aucune feuille ne redit ce que dit le rang', () => {
    const fautes: string[] = []
    for (const { cle, locales, feuille, rangs } of titres()) {
      if (rangs.length === 0 || !feuille) continue
      const css = Object.entries(feuilles).find(([c]) => c.endsWith(`/${feuille}`))?.[1]
      expect(css, `${cle} importe ${feuille}`).toBeDefined()
      const balise = cle.split(' ')[1] ?? ''
      for (const [, selecteurs = '', corps = ''] of sansCommentaires(css ?? '').matchAll(
        /([^{}]+)\{([^{}]*)\}/g,
      )) {
        const vise = selecteurs.split(',').some((s) => {
          const dernier = s.trim().split(/[\s>]+/).at(-1) ?? ''
          return dernier === balise || locales.some((l) => dernier === `.${l}`)
        })
        if (!vise) continue
        for (const ligne of corps.split(';')) {
          const propriete = ligne.split(':')[0]?.trim() ?? ''
          if (DIT_PAR_LE_RANG.includes(propriete)) {
            fautes.push(`${cle} : ${feuille} « ${selecteurs.trim()} » redit ${propriete}`)
          }
        }
      }
    }
    expect([...new Set(fautes)]).toEqual([])
  })
})
