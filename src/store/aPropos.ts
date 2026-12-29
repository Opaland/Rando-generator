import { create } from 'zustand'
import type { SectionAPropos } from '../core/sommaireAPropos.ts'

/**
 * « À propos » : ouvert ou non, et à quelle section (#768).
 *
 * Un store et non un état d'`App` : un lien « ? » vit au fond d'une section
 * du panneau, loin du dialogue qu'il ouvre.
 */
interface EtatAPropos {
  ouvert: boolean
  /** La section à amener, ou `null` : ouvert par son bouton, en haut. */
  section: SectionAPropos | null
  ouvrir: (section?: SectionAPropos) => void
  fermer: () => void
}

export const useAPropos = create<EtatAPropos>((set) => ({
  ouvert: false,
  section: null,
  ouvrir: (section) => {
    set({ ouvert: true, section: section ?? null })
  },
  fermer: () => {
    set({ ouvert: false, section: null })
  },
}))
