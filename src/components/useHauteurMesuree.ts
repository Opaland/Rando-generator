import { useEffect, type RefObject } from 'react'

/**
 * Publie la hauteur réelle de la barre sur la racine, zone sûre déduite :
 * la feuille, la fiche et les boutons de carte s'en écartent, et elle suit
 * le texte du navigateur (#756). `data-onglets` prévient les mesures qui
 * guettent un déplacement sans changement de taille (`useBandeAttribution`).
 */
export function useHauteurMesuree(barre: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = barre.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const racine = document.documentElement
    const mesurer = () => {
      const zoneSure = parseFloat(getComputedStyle(element).paddingBottom) || 0
      const hauteur = `${String(element.offsetHeight - zoneSure)}px`
      racine.style.setProperty('--hauteur-onglets', hauteur)
      racine.dataset.onglets = hauteur
    }
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      racine.style.removeProperty('--hauteur-onglets')
      delete racine.dataset.onglets
    }
  }, [barre])
}
