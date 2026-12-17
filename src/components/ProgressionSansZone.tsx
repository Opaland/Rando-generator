import styles from './ProgressionSansZone.module.css'

/**
 * L'onglet « Progression » sans zone (audit du 02/12, I4, #764).
 *
 * Tableau de bord, prochaine sortie et liste se mesurent sur les itinéraires
 * d'une zone : sans eux, chacun rend `null`. Sans objectif non plus, l'onglet
 * ne montrait qu'« Affichage » et « Installer » — rien ne disait pourquoi,
 * ni où aller. Le choix de zone vit dans l'onglet « Carte » : le bouton y
 * mène.
 *
 * Deux cas, deux phrases : aucune zone choisie, ou une zone choisie qui n'a
 * rien rendu — Overpass vide ou en erreur. Dans le second, « choisissez une
 * zone » serait faux ; l'onglet « Carte » dit pourquoi (relecture adverse
 * du 17/12).
 */
export function ProgressionSansZone({
  zoneChoisie,
  onChoisirUneZone,
}: {
  zoneChoisie: boolean
  onChoisirUneZone: () => void
}) {
  return (
    <section className={styles.vide} data-testid="progression-sans-zone">
      <p className={styles.texte}>
        {zoneChoisie
          ? 'La zone choisie n’a aucun itinéraire à mesurer : l’onglet Carte dit pourquoi.'
          : 'Votre progression se mesure sur les itinéraires balisés d’une zone. Choisissez-en une pour la voir.'}
      </p>
      <button
        type="button"
        className="btn-primary"
        data-testid="progression-choisir-zone"
        onClick={onChoisirUneZone}
      >
        Choisir une zone
      </button>
    </section>
  )
}
