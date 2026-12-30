import { useEffect, type RefObject } from 'react'

/**
 * Publie la hauteur réelle de la barre d'onglets, ou de la poignée de la
 * feuille, sur la racine, zone sûre déduite : la feuille, la fiche et les
 * boutons de carte s'en écartent, et elle suit le texte du navigateur (#756,
 * #1161). `data-onglets` et `data-poignee` préviennent les mesures qui
 * guettent un déplacement sans changement de taille (`useBandeAttribution`).
 *
 * Masquée — la poignée, au bureau —, elle ne publie rien : la valeur du jeton
 * reste.
 */
export function useHauteurMesuree(
  ref: RefObject<HTMLElement | null>,
  quoi: 'onglets' | 'poignee',
): void {
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const racine = document.documentElement
    const jeton = `--hauteur-${quoi}`
    const oublier = () => {
      racine.style.removeProperty(jeton)
      racine.removeAttribute(`data-${quoi}`)
    }
    const mesurer = () => {
      if (element.offsetHeight === 0) {
        oublier()
        return
      }
      // Le retrait de la poignée est le sien ; celui de la barre, la zone sûre.
      const zoneSure =
        quoi === 'onglets' ? parseFloat(getComputedStyle(element).paddingBottom) || 0 : 0
      const hauteur = `${String(element.offsetHeight - zoneSure)}px`
      racine.style.setProperty(jeton, hauteur)
      racine.dataset[quoi] = hauteur
    }
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      oublier()
    }
  }, [ref, quoi])
}
