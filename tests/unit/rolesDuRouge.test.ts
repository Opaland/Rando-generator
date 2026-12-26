import { describe, it, expect } from 'vitest'
import { NETWORK_COLOR_VARS } from '../../src/lib/networkDisplay.ts'

/**
 * Le rouge du balisage ne peint plus ni l'action ni la sélection (#732).
 *
 * Un même jeton, `--rouge-balisage`, disait « agir », « choisi » et « GR ».
 * Vingt-cinq déclarations ont pris un nom de rôle (`--action`,
 * `--selection`, `--erreur-bord`) ; aucune n'a changé de couleur, les rôles
 * valent encore le rouge. Ce que ce fichier garde, c'est que la confusion ne
 * revienne pas : une règle écrite demain d'après sa voisine reprendrait le
 * jeton de balisage **en silence**, puisque les valeurs coïncident.
 *
 * Ce qui a encore droit au rouge du balisage est nommé ci-dessous, règle par
 * règle, avec la raison. La liste n'est pas un état voulu partout : les
 * lignes marquées « à décider » attendent un rôle (filets d'avis : #728).
 * En retirer une est un progrès ; en ajouter une demande une raison.
 */
const FEUILLES: Record<string, string> = import.meta.glob(
  '../../src/**/*.css',
  { query: '?raw', import: 'default', eager: true },
)

const ADMIS: Record<string, string> = {
  // Le balisage lui-même.
  'index.css | .balise > span:last-child': 'la balise du logo',
  'ProgressBalise.module.css | .fill': 'la barre peinte en balise',
  'MapLegend.module.css | .lineDone': 'le trait « parcouru », tel que la carte le trace',
  'ItineraryCard.module.css | .card': 'la bande de la fiche, à la couleur du réseau',
  'ItineraryDetail.module.css | .panel': 'la bande de la fiche, à la couleur du réseau',
  'EmptyState.module.css | .card': 'la bande de l’accueil, reprise de la balise',
  // Le focus a son jeton, qui vaut le rouge en clair ; sur la carte, toujours
  // claire, le liseré ne suit pas le thème.
  'index.css | :root': 'les définitions : --couleur-focus et les rôles',
  'index.css | .maplibregl-map .maplibregl-ctrl-group button:focus:focus-visible':
    'le focus des commandes de carte',
  // À décider : ces emplois n'ont pas encore de rôle nommé.
  'ElevationChart.module.css | .chart:focus-visible': 'à décider : un focus hors jeton',
  'ElevationChart.module.css | .cursor line': 'à décider : le repère du profil',
  'ElevationChart.module.css | .cursor circle': 'à décider : le repère du profil',
  'History.module.css | .bar': 'à décider : les barres de l’historique',
  'BarreOnglets.module.css | .temoin': 'à décider : le témoin d’enregistrement',
  'BarreOnglets.module.css | .temoinPause': 'à décider : le témoin d’enregistrement',
  'Dashboard.module.css | .celebration': 'à décider : un filet d’avis (#728)',
  'TrackManager.module.css | .outing': 'à décider : un filet d’avis (#728)',
  'Dashboard.module.css | .busy': 'à décider : un état écrit en rouge',
  'ItineraryList.module.css | .done': 'à décider : un état écrit en rouge',
  'ZonePicker.module.css | .lieuError': 'à décider : une erreur écrite en rouge',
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
    expect(emplois.length).toBeGreaterThan(10)
  })

  it('aucune règle hors de la liste ne se peint au rouge du balisage', () => {
    expect(emplois.filter((emploi) => !(emploi in ADMIS))).toEqual([])
  })

  it('aucune ligne de la liste n’est morte', () => {
    expect(Object.keys(ADMIS).filter((cle) => !emplois.includes(cle))).toEqual([])
  })
})
