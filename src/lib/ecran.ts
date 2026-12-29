import { useEffect, useState } from 'react'

/**
 * Le point de rupture entre la feuille glissante et le panneau colonne.
 *
 * Il vivait uniquement dans les feuilles de style, ce qui suffisait tant que
 * seul le CSS avait besoin de le connaître. Depuis que la navigation par
 * onglets décide *quelles sections sont rendues* (issue #171), React doit le
 * connaître aussi : masquer la barre en CSS sans le dire au composant
 * laissait, sur grand écran, un seul onglet affiché et aucun moyen d'en
 * changer. Le défaut n'a pas été trouvé en relisant — il a fait s'enliser la
 * suite e2e entière.
 *
 * Une seule valeur, ici, et les médias-requêtes qui la reprennent portent un
 * commentaire renvoyant à ce fichier.
 */
export const LARGEUR_COMPACTE_MAX = 800

/**
 * La requête qui en dérive, pour quiconque interroge `matchMedia` : écrite
 * en clair dans `map/useCreditReplie.ts`, elle était d'accord avec la
 * constante sans que rien le garde (#610). `pointDeRupture.test.ts` refuse
 * maintenant toute largeur en pixels dans une requête des sources.
 */
export const REQUETE_COMPACTE = `(max-width: ${String(LARGEUR_COMPACTE_MAX)}px)`

/**
 * En dessous, la feuille n'a plus de mi-hauteur (#1109, `positionPeinte`).
 *
 * Jugement de présentation (§2). À mi-hauteur, il reste 48 % de la fenêtre
 * moins 111 px de poignée et d'onglets : 119 px à 480, soit cinq lignes. Un
 * téléphone debout est bien au-dessus ; dessous, il y a les fenêtres zoomées et
 * les petits téléphones couchés. Écartés : 400, qui laissait 85 px à
 * 512 × 410 (zoom à 250 %), et 600, qui retirait la carte aux petites tablettes.
 */
export const HAUTEUR_BASSE_MAX = 480

export const REQUETE_BASSE = `(max-height: ${String(HAUTEUR_BASSE_MAX)}px)`

/**
 * L'état initial lit `matchMedia` plutôt que de supposer : un rendu qui
 * commencerait par « large » puis corrigerait ferait clignoter la
 * disposition à chaque ouverture.
 */
function useRequete(texte: string): boolean {
  const [vraie, setVraie] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(texte).matches,
  )

  useEffect(() => {
    const requete = window.matchMedia(texte)
    const suivre = (evenement: MediaQueryListEvent) => {
      setVraie(evenement.matches)
    }
    requete.addEventListener('change', suivre)
    return () => {
      requete.removeEventListener('change', suivre)
    }
  }, [texte])

  return vraie
}

/** Vrai sur les écrans étroits — téléphones, et fenêtres réduites. */
export function useEcranCompact(): boolean {
  return useRequete(REQUETE_COMPACTE)
}

/** Vrai quand la fenêtre est trop basse pour une feuille à mi-hauteur. */
export function useEcranBas(): boolean {
  return useRequete(REQUETE_BASSE)
}
