import { create } from 'zustand'
import type { ReleveDesVillages } from '../core/village.ts'

/**
 * Le relevé des villages de la fiche ouverte (#1135).
 *
 * Trois endroits de la fiche en vivent — « Emporter » l'écrit, « Au village »
 * le montre, « Étapes » en tire ce qui ravitaille — et il meurt avec elle.
 */
interface EtatVillages {
  itineraryId: number | null
  releve: ReleveDesVillages | null
  /** Lu dans la réserve, et non reçu à l'instant : la fiche dit alors sa date. */
  garde: boolean
  /** Une fiche s'ouvre : ce qu'on savait de la précédente ne la regarde pas. */
  ouvrir: (itineraryId: number) => void
  /** Sans effet si la fiche a changé pendant l'attente. */
  poser: (itineraryId: number, releve: ReleveDesVillages, garde: boolean) => void
}

export const useVillages = create<EtatVillages>((set, get) => ({
  itineraryId: null,
  releve: null,
  garde: false,
  ouvrir: (itineraryId) => {
    set({ itineraryId, releve: null, garde: false })
  },
  poser: (itineraryId, releve, garde) => {
    if (get().itineraryId !== itineraryId) return
    // Une réserve lue en retard ne recouvre pas ce qu'Overpass vient de dire.
    if (garde && get().releve !== null) return
    set({ releve, garde })
  },
}))
