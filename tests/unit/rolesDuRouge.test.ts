import { describe, it, expect } from 'vitest'
import { NETWORK_COLOR_VARS } from '../../src/lib/networkDisplay.ts'

/**
 * Le rouge du balisage ne peint plus ni l'action ni la sélection (#732).
 *
 * Un même jeton, `--rouge-balisage`, disait « agir », « choisi » et « GR ».
 * Vingt-cinq déclarations ont pris un nom de rôle (`--action`,
 * `--selection`, `--erreur-bord`) ; l'action et la sélection sont
 * passées à l'encre (#965). Ce que ce fichier garde, c'est que la confusion ne
 * revienne pas : une règle écrite demain d'après sa voisine reprendrait le
 * jeton de balisage **en silence**, puisque les valeurs coïncident.
 *
 * Ce qui a encore droit au rouge du balisage est nommé ci-dessous, règle par
 * règle, avec la raison. Il n'y reste que le balisage et le témoin
 * d'enregistrement : le focus est passé à l'encre (#1096).
 */
const FEUILLES: Record<string, string> = import.meta.glob(
  '../../src/**/*.css',
  { query: '?raw', import: 'default', eager: true },
)

const ADMIS: Record<string, string> = {
  // Le balisage lui-même.
  'index.css | .balise > span:last-child': 'la balise du logo',
  'ItineraryCard.module.css | .card': 'la bande de la fiche, à la couleur du réseau',
  'ItineraryDetail.module.css | .panel': 'la bande de la fiche, à la couleur du réseau',
  'EmptyState.module.css | .card': 'la bande de l’accueil, reprise de la balise',
  'index.css | :root': 'la définition de --enregistrement (#732)',
}

/** Chaque règle qui emploie le rouge du balisage : « feuille | sélecteur ». */
function emploisDuRouge(): string[] {
  const reseaux = new Set(Object.keys(NETWORK_COLOR_VARS).map((r) => `.${r}`))
  const emplois = new Set<string>()
  for (const [chemin, source] of Object.entries(FEUILLES)) {
    const feuille = chemin.split('/').pop() ?? chemin
    const sansCommentaires = source.replace(/\/\*[\s\S]*?\*\//g, '')
    for (const regle of sansCommentaires.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const [, selecteurs = '', declarations = ''] = regle
      if (!/var\(--rouge-balisage(-lisible)?[,)]/.test(declarations)) continue
      // Le premier sélecteur d'un groupe suffit à nommer la règle.
      const selecteur = (selecteurs.split(',')[0] ?? '').replace(/\s+/g, ' ').trim()
      // Un badge de réseau peint le balisage : c'est sa place (#422).
      if (reseaux.has(selecteur)) continue
      emplois.add(`${feuille} | ${selecteur}`)
    }
  }
  return [...emplois].sort()
}

describe('le rouge du balisage ne porte plus de rôle d’interface (#732)', () => {
  const emplois = emploisDuRouge()

  it('la sonde lit bien les feuilles', () => {
    expect(emplois.length).toBeGreaterThan(3)
  })

  it('aucune règle hors de la liste ne se peint au rouge du balisage', () => {
    expect(emplois.filter((emploi) => !(emploi in ADMIS))).toEqual([])
  })

  it('aucune ligne de la liste n’est morte', () => {
    expect(Object.keys(ADMIS).filter((cle) => !emplois.includes(cle))).toEqual([])
  })

  /*
    `:root` est admis pour `--enregistrement` : sans cette garde-ci, le focus
    et l'erreur y reprendraient le rouge du GR sans que rien ne le dise. Lu
    dans toutes les déclarations, thème sombre et gros texte compris (#1096).
  */
  it.each(['--couleur-focus', '--erreur-bord'])('%s ne vaut jamais le rouge du balisage', (jeton) => {
    const css = Object.entries(FEUILLES)
      .filter(([chemin]) => chemin.endsWith('/index.css'))
      .map(([, source]) => source.replace(/\/\*[\s\S]*?\*\//g, ''))
      .join('')
    const valeurs = [...css.matchAll(new RegExp(`${jeton}:\\s*([^;]+);`, 'g'))].map((m) => m[1] ?? '')
    expect(valeurs.length).toBeGreaterThan(0)
    expect(valeurs.filter((v) => /rouge-balisage|#c8102e/i.test(v))).toEqual([])
  })
})
