import { ALL_FILTERS, itineraryFacts, matchesFilters, type DiscoveryFilters } from './discovery.ts'
import { isCompleted } from './milestones.ts'
import type { CompletionResult, Itinerary } from './types.ts'
import { displayName, formatDuration } from '../lib/format.ts'

/**
 * Le guide de sortie : Claude choisit une sortie parmi les itinéraires
 * **publics** de la zone chargée, avec deux outils qui s'exécutent ici.
 *
 * Il ne reçoit ni position, ni coordonnée, ni itinéraire du réseau `PERSO`,
 * ni rien des traces au-delà de la part parcourue de chaque itinéraire, et
 * s'il est déjà fait. Il ne change rien dans l'application : il propose, et c'est la personne qui
 * ouvre une fiche.
 */

export const CHERCHER = 'chercher_itineraires'
export const PROPOSER = 'proposer_sorties'

/** Au-delà, la liste coûte des jetons sans aider à choisir. */
const MAX_RENDUS = 15
const MAX_PROPOSITIONS = 3

interface Outil {
  name: string
  description: string
  input_schema: { type: 'object'; properties: Record<string, unknown>; required: string[]; additionalProperties: false }
  strict: true
}

const NOMBRE = (description: string) => ({ type: 'number', description })

export const OUTILS_DU_GUIDE: readonly Outil[] = [
  {
    name: CHERCHER,
    description:
      'Cherche parmi les itinéraires balisés publics de la zone chargée. Rend au plus quinze itinéraires avec longueur, dénivelé publié (souvent absent), durée, forme, part déjà parcourue et dejaFait (bouclé, ou déclaré fait par la personne), plus le nombre total trouvé. Tous les critères sont facultatifs.',
    input_schema: {
      type: 'object',
      properties: {
        minKm: NOMBRE('Longueur minimale en km.'),
        maxKm: NOMBRE('Longueur maximale en km.'),
        maxDeniveleM: NOMBRE('Dénivelé positif maximal en mètres. Un dénivelé inconnu n’est pas écarté.'),
        maxMinutes: NOMBRE('Durée maximale en minutes.'),
        boucle: { type: 'boolean', description: 'true : seulement les boucles.' },
        nonTermines: { type: 'boolean', description: 'true : seulement ceux que la personne n’a pas encore bouclés.' },
        nom: { type: 'string', description: 'Partie du nom ou du numéro.' },
      },
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: PROPOSER,
    description:
      'Rend la réponse finale : une à trois sorties, chacune avec son identifiant et une raison d’une phrase. À appeler une fois, après la recherche.',
    input_schema: {
      type: 'object',
      properties: {
        propositions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'integer', description: 'Identifiant rendu par la recherche.' },
              raison: { type: 'string', description: 'Pourquoi cette sortie répond à la demande.' },
            },
            required: ['id', 'raison'],
            additionalProperties: false,
          },
        },
      },
      required: ['propositions'],
      additionalProperties: false,
    },
    strict: true,
  },
]

export interface DonneesDuGuide {
  itineraires: readonly Itinerary[]
  /** `null` tant que l'avancement n'est pas calculé : une mesure qui manque, pas « rien de fait ». */
  resultats: readonly CompletionResult[] | null
  /** Le seuil « bouclé » choisi dans les réglages, en pourcentage. */
  seuilBoucle: number
  /** Les itinéraires cochés à la main : faits, sans mesure. */
  coches: ReadonlySet<number>
}

export interface Proposition {
  id: number
  raison: string
}

/** Aucun chiffre dans une erreur : ses nombres entreraient dans les faits vérifiés. */
class EntreeInvalide extends Error {}

const unDecimal = (x: number): number => Math.round(x * 10) / 10

/** Les itinéraires qu'on peut proposer : publics, et des parcours qu'on suit. */
function proposables(itineraires: readonly Itinerary[]): Itinerary[] {
  return itineraires.filter((i) => i.network !== 'PERSO' && i.forme !== 'reseau')
}

function positif(entree: Record<string, unknown>, cle: string): number | null {
  const v = entree[cle]
  if (v === undefined || v === null) return null
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
    throw new EntreeInvalide(`${cle} doit être un nombre positif`)
  }
  return v
}

function chercher(entree: Record<string, unknown>, donnees: DonneesDuGuide) {
  const filtres: DiscoveryFilters = {
    ...ALL_FILTERS,
    minKm: positif(entree, 'minKm'),
    maxKm: positif(entree, 'maxKm'),
    maxGain: positif(entree, 'maxDeniveleM'),
    maxMinutes: positif(entree, 'maxMinutes'),
    shape: entree.boucle === true ? 'loop' : 'all',
  }
  const nonTermines = entree.nonTermines === true
  if (nonTermines && donnees.resultats === null) {
    throw new EntreeInvalide('avancement pas encore calculé : ne filtrez pas sur le non terminé')
  }
  const faits = donnees.resultats === null ? null : new Map(donnees.resultats.map((r) => [r.itineraryId, r]))
  const nom = typeof entree.nom === 'string' ? entree.nom.trim().toLocaleLowerCase('fr') : ''

  // Le même « bouclé » que la liste et la fiche, pas 100 % : une vraie trace n'y arrive presque jamais.
  const fini = (id: number, r: CompletionResult | undefined): boolean =>
    donnees.coches.has(id) || isCompleted(r?.pct ?? 0, donnees.seuilBoucle)

  const trouves = proposables(donnees.itineraires)
    .map((i) => {
      const r = faits?.get(i.osmRelationId)
      return { i, f: itineraryFacts(i), r, boucle: fini(i.osmRelationId, r) }
    })
    .filter(({ i, f, boucle }) => {
      if (!matchesFilters(f, filtres)) return false
      if (nonTermines && boucle) return false
      return nom === '' || `${i.ref ?? ''} ${i.name ?? ''}`.toLocaleLowerCase('fr').includes(nom)
    })
    // Les plus avancés d'abord : ce sont ceux qu'on a une raison de finir. Les bouclés après.
    .sort((a, b) => Number(a.boucle) - Number(b.boucle) || (b.r?.pct ?? 0) - (a.r?.pct ?? 0) || a.f.meters - b.f.meters)

  return {
    trouves: trouves.length,
    itineraires: trouves.slice(0, MAX_RENDUS).map(({ i, f, r, boucle }) => {
      const coche = donnees.coches.has(i.osmRelationId)
      // Coché sans trace : « 0 % » le dirait jamais fait. La mesure manque.
      const mesure = faits !== null && !(coche && !r?.doneMeters)
      return {
        id: i.osmRelationId,
        nom: displayName(i),
        reseau: i.network,
        km: unDecimal(f.meters / 1000),
        deniveleM: f.gainMeters,
        // En toutes lettres : « 150 » rendu en « 2 h 30 » serait refusé à la vérification.
        duree: formatDuration(f.minutes),
        dureeEstimee: f.minutesSource === 'estimated',
        forme: f.shape === 'loop' ? 'boucle' : f.shape === 'linear' ? 'aller simple' : null,
        dejaFait: faits === null && !coche ? null : boucle,
        pct: mesure ? unDecimal(r?.pct ?? 0) : null,
        kmRestants: mesure && !coche ? unDecimal(Math.max(0, f.meters - (r?.doneMeters ?? 0)) / 1000) : null,
      }
    }),
  }
}

/** Les propositions d'une entrée de `proposer_sorties`, telles que Claude les a écrites. */
export function propositionsRetenues(entree: unknown): Proposition[] {
  const liste = (entree as { propositions?: unknown } | null)?.propositions
  if (!Array.isArray(liste)) return []
  return liste.flatMap((p: unknown) => {
    const { id, raison } = (p ?? {}) as Record<string, unknown>
    return typeof id === 'number' && typeof raison === 'string' && raison.trim() ? [{ id, raison: raison.trim() }] : []
  })
}

function proposer(entree: Record<string, unknown>, donnees: DonneesDuGuide) {
  const retenues = propositionsRetenues(entree)
  const recues = Array.isArray(entree.propositions) ? entree.propositions.length : 0
  if (recues === 0 || recues > MAX_PROPOSITIONS || retenues.length !== recues) {
    throw new EntreeInvalide('proposez une à trois sorties, chacune avec son identifiant et une raison')
  }
  const connus = new Set(proposables(donnees.itineraires).map((i) => i.osmRelationId))
  if (!retenues.every((p) => connus.has(p.id))) {
    throw new EntreeInvalide('identifiant inconnu : prenez-le dans le résultat d’une recherche')
  }
  return { recu: retenues.length }
}

/** Exécute un outil : un résultat, ou `{ erreur }` que Claude peut corriger. */
export function executerOutilDuGuide(nom: string, entreeBrute: unknown, donnees: DonneesDuGuide): unknown {
  const entree =
    entreeBrute !== null && typeof entreeBrute === 'object' ? (entreeBrute as Record<string, unknown>) : {}
  try {
    if (nom === CHERCHER) return chercher(entree, donnees)
    if (nom === PROPOSER) return proposer(entree, donnees)
    return { erreur: 'outil inconnu' }
  } catch (e) {
    if (e instanceof EntreeInvalide) return { erreur: e.message }
    throw e
  }
}
