import { create } from 'zustand'
import type { ReleveDesVillages } from '../core/village.ts'

/**
 * Reçu à l'instant et gardé, relu de l'appareil (la fiche dit alors sa date),
 * ou reçu sans avoir pu être gardé : il faut alors pouvoir le redemander.
 */
export type OrigineDuReleve = 'recu' | 'reserve' | 'non-garde'

/**
 * Le relevé des villages de la fiche ouverte (#1135).
 *
 * Trois endroits de la fiche en vivent — « Emporter » l'écrit, « Au village »
 * le montre, « Étapes » en tire ce qui ravitaille — et il meurt avec elle.
 */
interface EtatVillages {
  itineraryId: number | null
  releve: ReleveDesVillages | null
  origine: OrigineDuReleve | null
  /** Une fiche s'ouvre : ce qu'on savait de la précédente ne la regarde pas. */
  ouvrir: (itineraryId: number) => void
  /** Sans effet si la fiche a changé pendant l'attente. */
  poser: (itineraryId: number, releve: ReleveDesVillages, origine: OrigineDuReleve) => void
}

export const useVillages = create<EtatVillages>((set, get) => ({
  itineraryId: null,
  releve: null,
  origine: null,
  ouvrir: (itineraryId) => {
    set({ itineraryId, releve: null, origine: null })
  },
  poser: (itineraryId, releve, origine) => {
    if (get().itineraryId !== itineraryId) return
    // Une réserve lue en retard ne recouvre pas ce qu'Overpass vient de dire.
    if (origine === 'reserve' && get().releve !== null) return
    set({ releve, origine })
  },
}))
