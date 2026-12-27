import styles from './TrackManager.module.css'

/**
 * Le chemin pour qui a ses sorties dans Strava (#914, point 2).
 *
 * Venir de Strava était un cul-de-sac : une mention grise sous l'import,
 * sans mode d'emploi. Les étapes se déplient ici, là où l'on importe.
 *
 * Les libellés entre guillemets sont ceux de l'aide de Strava en français,
 * lue le 27/12/2026 (« Comment exporter mes données Strava ? »,
 * support.strava.com/hc/fr/articles/216918437). Elle dit aussi que l'export
 * n'est possible que sur le site, et que le lien « peut prendre quelques
 * heures ». Ces libellés sont ceux d'un tiers : ils peuvent changer sans
 * que rien ici ne le signale.
 *
 * Elle ne dit pas ce que contient l'archive. Ce que Sentiers y lit — les
 * traces du dossier d'activités, les noms et les sports de la liste — vient
 * de `core/zip.ts` et `core/activitesStrava.ts`, pas d'elle.
 */
export function VenirDeStrava() {
  return (
    <details className={styles.strava} data-testid="venir-de-strava">
      <summary className={styles.stravaTitre}>Je viens de Strava</summary>
      <ol className={styles.stravaEtapes} data-testid="venir-de-strava-etapes">
        <li data-testid="venir-de-strava-premiere">
          Ouvrez le <strong>site</strong> strava.com — l’application ne le
          propose pas. Votre nom, en haut à droite, puis «&nbsp;Paramètres&nbsp;», puis
          «&nbsp;Mon compte&nbsp;».
        </li>
        <li>
          Sous «&nbsp;Télécharger votre compte&nbsp;», choisissez «&nbsp;Démarrer&nbsp;», puis
          «&nbsp;Demander le téléchargement&nbsp;».
        </li>
        <li>
          Strava vous envoie un lien par e-mail : cela peut prendre quelques
          heures.
        </li>
        <li data-testid="venir-de-strava-derniere">
          Donnez ici le fichier .zip reçu, sans l’ouvrir. Quand Sentiers
          reconnaît le sport, le vélo ou la natation sont laissés de côté.
          Beaucoup de photos dans vos activités ? L’archive est lourde :
          faites-le plutôt sur un ordinateur.
        </li>
      </ol>
      <p className={styles.stravaUne}>
        Pour une seule sortie : toujours sur le site, ouvrez l’activité, menu
        «&nbsp;Plus&nbsp;» (…), puis «&nbsp;Exporter au format GPX&nbsp;».
      </p>
    </details>
  )
}
