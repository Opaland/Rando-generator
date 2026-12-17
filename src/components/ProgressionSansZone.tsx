import styles from './ProgressionSansZone.module.css'

/**
 * L'onglet « Progression » sans zone (audit du 02/12, I4, #764).
 *
 * Tableau de bord, objectifs, prochaine sortie et liste se mesurent sur les
 * itinéraires d'une zone : sans zone, chacun rend `null`, et l'onglet ne
 * montrait plus qu'« Affichage » et « Installer ». Rien ne disait pourquoi,
 * ni où aller. Le choix de zone vit dans l'onglet « Carte » : le bouton y
 * mène.
 */
export function ProgressionSansZone({
  onChoisirUneZone,
}: {
  onChoisirUneZone: () => void
}) {
  return (
    <section className={styles.vide} data-testid="progression-sans-zone">
      <p className={styles.texte}>
        Votre progression se mesure sur les itinéraires balisés d’une zone.
        Choisissez-en une pour la voir.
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
