import styles from './Dashboard.module.css'

/**
 * Le bouton sous le grand chiffre du tableau de bord.
 *
 * Sans rien de mesuré ni de déclaré, « enregistrer mon bilan en image »
 * proposait le bilan de rien (#914, parcours du 26/12) : le bouton propose
 * alors ce qui manque, et le bilan revient dès qu'il a de quoi dire.
 */
export function ActionDuBilan({
  vide,
  onAjouterDesSorties,
  onPartager,
}: {
  vide: boolean
  onAjouterDesSorties: () => void
  onPartager: () => void
}) {
  return vide ? (
    <button
      type="button"
      className={`btn-sur-sombre ${styles.share}`}
      data-testid="ajouter-mes-sorties"
      onClick={onAjouterDesSorties}
    >
      Ajouter mes sorties
    </button>
  ) : (
    <button
      type="button"
      className={`btn-sur-sombre ${styles.share}`}
      data-testid="share-summary"
      onClick={onPartager}
    >
      Enregistrer mon bilan en image
    </button>
  )
}
