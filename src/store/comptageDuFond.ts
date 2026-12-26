import { create } from 'zustand'
import type { MatchResult } from '../core/matching.ts'
import type { Itinerary } from '../core/types.ts'
import {
  itineraireDuReseau,
  lireLeReseauParcouru,
  reseauNonParcouru,
  type ReseauParcouru,
} from '../core/reseauParcouru.ts'
import { apparierReseauEtPersos } from './apparierReseauEtPersos.ts'
import { computeMatching, type MatchingInput } from './matchingClient.ts'
import { useReseauDeFond } from './reseauDeFond.ts'

/**
 * Ce que les traces ont parcouru du réseau du Département (#909).
 *
 * Un store à part, comme `reseauDeFond.ts` et pour la même raison : rien ici
 * ne se persiste, tout se recalcule, et #155 refuse que le store des données
 * regrossisse. À part aussi du réseau lui-même : celui-ci dit ce qui est
 * **peint**, celui-là ce qui est **compté**, et le second peut arriver bien
 * après le premier.
 */
export const useFondParcouru = create<ReseauParcouru>(() => reseauNonParcouru())

/** Les traces telles que la progression vient de les apparier. */
type Marche = MatchingInput & { customItineraries: Itinerary[] }

/**
 * La dernière marche reçue : le réseau peut arriver après les traces (zone
 * choisie, fichier en route), ou les traces après le réseau (import).
 */
let derniereMarche: Marche | null = null
/** Seul le dernier comptage demandé s'applique. */
let dernierComptage = 0
/** Le numéro du dernier appariement de progression demandé. */
let dernierTour = 0

async function compter(): Promise<void> {
  const comptage = ++dernierComptage
  const { reseau } = useReseauDeFond.getState()
  const marche = derniereMarche
  if (
    marche === null ||
    reseau.features.length === 0 ||
    marche.trackPoints.length === 0
  ) {
    useFondParcouru.setState(reseauNonParcouru(), true)
    return
  }
  const itineraire = itineraireDuReseau(
    reseau,
    marche.computedAt,
    marche.stepMeters,
  )
  const { samples } = await computeMatching({
    ...marche,
    itineraries: [itineraire],
  })
  if (comptage !== dernierComptage) return
  useFondParcouru.setState(
    lireLeReseauParcouru(itineraire, samples, marche.stepMeters),
    true,
  )
}

// Le réseau change (zone choisie, quittée, fichier arrivé) : on recompte, et
// le compte de l'ancienne zone ne reste pas affiché sous la nouvelle.
useReseauDeFond.subscribe((etat, avant) => {
  if (etat.reseau !== avant.reseau) void compter()
})

/**
 * L'appariement de la progression, suivi du comptage du réseau du
 * Département sur **la même marche** : mêmes points, mêmes horodatages,
 * mêmes coupures, même tolérance — une seule règle (§4ter).
 *
 * Le comptage part après la progression et sans qu'on l'attende : le
 * pourcentage de la zone n'attend pas des milliers de kilomètres de fond.
 * Il est refait à chaque progression, même si ni les traces ni le réseau
 * n'ont changé (coût à mesurer, issue de suivi de la revue du 26/12). Le bilan d'une sortie
 * (`toggleOutingDetail`) ne passe pas par ici : il n'apparie qu'une trace.
 */
export async function apparierLaProgression(
  entree: MatchingInput & { customItineraries: Itinerary[] },
): Promise<{ result: MatchResult; customResult: MatchResult | null }> {
  const tour = ++dernierTour
  const rendu = await apparierReseauEtPersos(entree)
  // Deux calculs lancés coup sur coup ne finissent pas dans l'ordre : celui
  // qui a des itinéraires perso fait deux allers-retours. Seul le dernier
  // **demandé** donne sa marche.
  if (tour !== dernierTour) return rendu
  // Toute l'entrée sauf les itinéraires : un champ ajouté demain à
  // `MatchingInput` suit sans qu'on y pense (§4ter).
  derniereMarche = { ...entree, itineraries: [], customItineraries: [] }
  void compter()
  return rendu
}
