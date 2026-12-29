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
 * règle, avec la raison. Il n'y reste que le balisage et le focus : en
 * ajouter une demande une raison.
 */
const FEUILLES: Record<string, string> = import.meta.glob(
  '../../src/**/*.css',
  { query: '?raw', import: 'default', eager: true },
)

const ADMIS: Record<string, string> = {
  // Le balisage lui-même.
  'index.css | .balise > span:last-child': 'la balise du logo',
  'ProgressBalise.module.css | .fill': 'la barre peinte en balise',
  'ItineraryCard.module.css | .card': 'la bande de la fiche, à la couleur du réseau',
  'ItineraryDetail.module.css | .panel': 'la bande de la fiche, à la couleur du réseau',
  'EmptyState.module.css | .card': 'la bande de l’accueil, reprise de la balise',
  // Le focus a son jeton, qui vaut le rouge en clair ; sur la carte, toujours
  // claire, le liseré ne suit pas le thème.
  'index.css | :root': 'les définitions : --couleur-focus et les rôles',
  'index.css | .maplibregl-map .maplibregl-ctrl-group button:focus:focus-visible':
    'le focus des commandes de carte',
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
    expect(emplois.length).toBeGreaterThan(5)
  })

  it('aucune règle hors de la liste ne se peint au rouge du balisage', () => {
    expect(emplois.filter((emploi) => !(emploi in ADMIS))).toEqual([])
  })

  it('aucune ligne de la liste n’est morte', () => {
    expect(Object.keys(ADMIS).filter((cle) => !emplois.includes(cle))).toEqual([])
  })
})
