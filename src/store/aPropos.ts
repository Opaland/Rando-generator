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
  /** Le guide de démarrage rouvert depuis « À propos » (#767), avec ou sans données. */
  guideDemande: boolean
  demanderLeGuide: () => void
  oublierLeGuide: () => void
}

/** L'ancre par laquelle `pourquoi.html` ouvre « À propos » (#767). */
export const ANCRE_A_PROPOS = '#a-propos'

export const useAPropos = create<EtatAPropos>((set, get) => ({
  ouvert: window.location.hash === ANCRE_A_PROPOS,
  section: null,
  guideDemande: false,
  ouvrir: (section) => {
    set({ ouvert: true, section: section ?? null })
  },
  fermer: () => {
    // Fermé, il ne revient pas au rechargement suivant.
    if (window.location.hash === ANCRE_A_PROPOS) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    set({ ouvert: false, section: null })
  },
  demanderLeGuide: () => {
    get().fermer()
    set({ guideDemande: true })
  },
  oublierLeGuide: () => {
    set({ guideDemande: false })
  },
}))
