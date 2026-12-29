import { describe, it, expect } from 'vitest'
import indexCssBrut from '../../src/index.css?raw'

/**
 * Tous les jetons employés existent (revue du design system).
 *
 * `--vert-foret` était utilisé dans `Backup.module.css` et défini nulle
 * part. En CSS, cela ne casse rien de visible : la déclaration est invalide,
 * la propriété n'est pas appliquée, et l'élément hérite. Le bouton n'avait
 * donc pas la couleur qu'on croyait lui avoir donnée, et rien ne le disait —
 * ni le navigateur, ni le lint, ni une relecture.
 *
 * Les feuilles sont lues par `import.meta.glob` plutôt que par `node:fs` :
 * pas de types Node à installer, et une seule façon de résoudre les chemins,
 * la même que celle du build.
 */
const feuillesBrutes = import.meta.glob('../../src/components/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Les variables posées en ligne par un composant, avec une valeur de repli. */
const POSEES_EN_LIGNE = new Set(['--couleur-reseau', '--trait-sur-reseau'])

/**
 * Les commentaires sont retirés avant tout examen. Sans cela, « issue #169 »
 * est lu comme une couleur écrite en dur — le premier essai de ce test a
 * échoué exactement là-dessus.
 */
function sansCommentaires(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

const indexCss = sansCommentaires(indexCssBrut)

const feuilles: { nom: string; css: string }[] = Object.entries(feuillesBrutes)
  .map(([chemin, css]) => ({
    nom: chemin.split('/').pop() ?? chemin,
    css: sansCommentaires(css),
  }))
  .sort((a, b) => a.nom.localeCompare(b.nom))

const definis = new Set(
  [...indexCss.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((m) => m[1] as string),
)

describe('les jetons du design system', () => {
  it('sont lus, et il y en a un nombre plausible', () => {
    // Un glob qui ne trouve rien rendrait tous les tests suivants verts pour
    // la pire raison : ils n'auraient rien examiné.
    expect(feuilles.length).toBeGreaterThan(15)
    expect(definis.size).toBeGreaterThan(25)
  })

  it('sont tous définis là où ils sont employés', () => {
    const manquants: string[] = []
    for (const { nom, css } of [...feuilles, { nom: 'index.css', css: indexCss }]) {
      for (const m of css.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) {
        const jeton = m[1] as string
        if (definis.has(jeton) || POSEES_EN_LIGNE.has(jeton)) continue
        // Une feuille peut nommer une valeur pour elle seule (`--quart`).
        if (new RegExp(`^\\s*${jeton}\\s*:`, 'm').test(css)) continue
        manquants.push(`${nom} → ${jeton}`)
      }
    }
    expect(manquants).toEqual([])
  })

  it('sont employés plutôt que recopiés en dur pour les tailles', () => {
    // Quarante-six tailles étaient écrites en dur, dont quatre valeurs pour
    // une même intention. Ce test empêche la dérive de recommencer.
    const enDur: string[] = []
    for (const { nom, css } of feuilles) {
      for (const m of css.matchAll(/font-size:\s*([^;]+);/g)) {
        const valeur = (m[1] as string).trim()
        // `min(var(--…), …)` plafonne un palier, il n'en invente pas un.
        if (/^(min\()?var\(--texte-/.test(valeur)) continue
        // `inherit` et les tailles relatives suivent l'échelle au lieu de la
        // contourner : elles ne sont pas une dérive.
        //
        // L'expression est ancrée à dessein. Une première version excluait
        // tout ce qui « finit par em » — ce qui avale aussi `rem`, donc
        // précisément ce que ce test doit attraper. Vérifié : le garde-fou
        // était devenu creux, et seule la réintroduction du défaut l'a montré.
        if (valeur === 'inherit' || /^[\d.]+(%|em)$/.test(valeur)) continue
        enDur.push(`${nom} → font-size: ${valeur}`)
      }
    }
    expect(enDur).toEqual([])
  })

  it('sont employés plutôt que recopiés en dur pour les couleurs', () => {
    const enDur: string[] = []
    for (const { nom, css } of feuilles) {
      for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        enDur.push(`${nom} → ${m[0]}`)
      }
    }
    expect(enDur).toEqual([])
  })

  /*
    Sept pas et trois rayons, plus la pilule (#1099). Un huitième demande de
    changer cette ligne.
  */
  it('sept pas et trois rayons, plus la pilule', () => {
    const valeurs = (prefixe: RegExp) =>
      Object.fromEntries(
        [...indexCss.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gm)]
          .filter(([, nom = '']) => prefixe.test(nom))
          .map(([, nom = '', valeur = '']) => [nom, valeur]),
      )
    expect(valeurs(/^--(pas|espace)-/)).toEqual({
      '--pas-1': '4px',
      '--pas-2': '8px',
      '--pas-3': '12px',
      '--pas-4': '16px',
      '--pas-5': '24px',
      '--pas-6': '32px',
      '--pas-7': '48px',
    })
    expect(valeurs(/^--rayon/)).toEqual({
      '--rayon-balise': '2px',
      '--rayon': '8px',
      '--rayon-feuille': '16px',
      '--rayon-pilule': '999px',
    })
  })

  it('aucun espacement ni rayon écrit en dur', () => {
    // La feuille globale et celle d'`App` comprises : les deux rayons de la
    // feuille du téléphone et celui de la pilule s'y cachaient.
    const toutes = import.meta.glob('../../src/*.module.css', {
      query: '?raw',
      import: 'default',
      eager: true,
    })
    const lues = [
      ...feuilles,
      { nom: 'index.css', css: indexCss },
      ...Object.entries(toutes).map(([nom, css]) => ({ nom, css: sansCommentaires(css) })),
    ]
    expect(lues.length).toBeGreaterThan(feuilles.length + 1)
    const enDur = lues.flatMap(({ nom, css }) =>
      [...css.matchAll(/(?:^|[\s;{])((?:padding|margin|border-radius)[a-z-]*|(?:row-|column-)?gap):\s*([^;}]+)/g)]
        // `-1px` : le retrait des textes réservés aux lecteurs d'écran.
        .filter(([, , valeur = '']) => /(?<![\d.-])[1-9][\d.]*px/.test(valeur))
        .map(([, prop = '', valeur = '']) => `${nom} → ${prop}: ${valeur}`),
    )
    expect(enDur).toEqual([])
  })

  /*
    Dix paliers sont nés d'un fichier à l'autre, sans que personne l'ait
    décidé (#1097). Un sixième palier demande de changer cette ligne, donc
    de dire pourquoi ; une seconde pile de polices aussi.
  */
  it('cinq tailles de texte et une pile de polices, pas une de plus', () => {
    const tailles = [...definis].filter((j) => j.startsWith('--texte-') && j !== '--texte-sur-couleur')
    expect(tailles.sort()).toEqual([
      '--texte-courant',
      '--texte-heros',
      '--texte-mention',
      '--texte-titre-1',
      '--texte-titre-2',
    ])
    expect([...definis].filter((j) => j.startsWith('--font-'))).toEqual(['--font-sans'])
    const autres = [...feuilles, { nom: 'index.css', css: indexCss }].flatMap(({ nom, css }) =>
      [...css.matchAll(/font-family:\s*([^;]+);/g)]
        .map((m) => (m[1] as string).trim())
        .filter((v) => v !== 'var(--font-sans)' && v !== 'inherit')
        .map((v) => `${nom} → ${v}`),
    )
    expect(autres).toEqual([])
  })
})
