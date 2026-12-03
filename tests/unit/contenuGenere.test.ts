import { describe, it, expect } from 'vitest'

/*
  #757 (audit d'accessibilité du 02/12, A14) : un `content: "▾"` sans texte
  alternatif est **lu** par le lecteur d'écran — « ▾ » à chaque titre de
  section. La forme juste existait déjà dans `ZonePicker.module.css`
  (`content: '▾' / ''`), et pas dans `src/index.css` : deux feuilles, la
  même règle, un trou (§4ter). La règle se lit donc sur **toutes** les
  feuilles, pas sur celle qu'on vient de corriger.

  Un `content` non vide est décoratif ici par construction (chevrons,
  puces) : il porte un texte alternatif vide, `/ ''`. La forme sans
  alternative n'est admise que comme repli, immédiatement suivie de la
  forme avec — pour les navigateurs qui ignoreraient la syntaxe `/`.
*/
const FEUILLES = import.meta.glob<string>('../../src/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const SANS_ALTERNATIVE = /^\s*content:\s*(['"])(?!\1)[^'"]+\1\s*;/
const AVEC_ALTERNATIVE = /^\s*content:\s*(['"])[^'"]*\1\s*\/\s*(['"])[^'"]*\2\s*;/

describe('le contenu généré en CSS porte un texte alternatif (#757)', () => {
  it('lit bien les feuilles du dépôt', () => {
    expect(Object.keys(FEUILLES).length).toBeGreaterThan(20)
  })

  for (const [chemin, texte] of Object.entries(FEUILLES)) {
    it(chemin.replace('../../', ''), () => {
      const lignes = texte.split('\n')
      const fautes = lignes.flatMap((ligne, i) =>
        SANS_ALTERNATIVE.test(ligne) && !AVEC_ALTERNATIVE.test(lignes[i + 1] ?? '')
          ? [`ligne ${String(i + 1)} : ${ligne.trim()}`]
          : [],
      )
      expect(fautes, 'content sans texte alternatif : ajouter « / \'\' » (décoratif)').toEqual([])
    })
  }
})
