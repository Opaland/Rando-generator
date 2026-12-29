/**
 * Quel critère vide la liste (issue #744).
 *
 * « Élargissez les critères » ne disait pas lequel, alors qu'un seul suffit
 * souvent à tout écarter.
 */
export interface Critere<T> {
  /** Avec son article : « la forme », « le sol ». */
  nom: string
  passe: (element: T) => boolean
}

/** Les critères qui, relâchés seuls, rendraient au moins un résultat. */
export function criteresAElargir<T>(
  elements: readonly T[],
  criteres: readonly Critere<T>[],
): string[] {
  return criteres
    .filter((relache) =>
      elements.some((e) => criteres.every((c) => c === relache || c.passe(e))),
    )
    .map((c) => c.nom)
}

export const LISTE_VIDE = 'Aucun itinéraire ne correspond.'

export function conseilDeListeVide(noms: readonly string[]): string {
  const quoi = noms.length === 0 ? 'les critères' : noms.join(' ou ')
  return `Élargissez ${quoi} — ou chargez une zone voisine.`
}
