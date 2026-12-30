import { useAppStore } from '../store/appStore.ts'
import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { parTestId, rendreLeFocusA } from '../lib/focusSuivant.ts'
import { Avis } from './Avis.tsx'
import styles from './TrackManager.module.css'

/**
 * Ce que l'import a à dire une fois fini, hors « n traces importées » :
 * ce qu'il a laissé de côté exprès — les activités d'un autre sport d'un
 * export Strava (#910) —, et ce qui a échoué.
 *
 * Deux cadres, parce que ce sont deux choses : vu le 26/12, un vélo écarté
 * s'annonçait dans le rouge des erreurs, comme une panne.
 *
 * Ce panneau vit loin dans un côté déroulant plus long que l'écran : sans
 * le défilement, un retour d'import a un rectangle valide et reste hors
 * champ (issue #499, même famille que #497).
 */
export function RetoursDImport({
  onRevoir,
  occupe,
}: {
  /** Relire les activités écartées, pour les reprendre une à une (#963). */
  onRevoir: () => void
  occupe: boolean
}) {
  const erreurs = useAppStore((s) => s.importErrors)
  const avis = useAppStore((s) => s.importAvis)
  const ecartees = useAppStore((s) => s.importEcartees.length > 0)
  const effacer = useAppStore((s) => s.clearImportErrors)
  // L'avis arrive avant les erreurs, posées à la fin de l'import : le
  // compte relance le défilement quand le second cadre rejoint le premier.
  const combien = erreurs.length + avis.length
  const ref = useDefilerVersAlerte<HTMLDivElement>(combien > 0, combien)
  return (
    <div ref={ref} className={combien > 0 ? styles.retours : styles.retoursVides}>
      {/* La zone annoncée précède son contenu : née avec lui, elle se tait
          selon les lecteurs d'écran (#963). */}
      <div role="status">
        {avis.length > 0 && (
          <Avis ton="neutre" signe="info" mot="À savoir." testId="gpx-avis">
            <ul>
              {avis.map((ligne) => (
                <li key={ligne}>{ligne}</li>
              ))}
            </ul>
          </Avis>
        )}
      </div>
      {ecartees && (
        <button
          type="button"
          className={styles.retoursOk}
          data-testid="gpx-revoir-ecartees"
          disabled={occupe}
          onClick={() => {
            // Ce bouton s'en va : le focus va à « OK », qui reste.
            rendreLeFocusA(parTestId('gpx-retours-ok'))
            onRevoir()
          }}
        >
          Voir les activités laissées de côté
        </button>
      )}
      {erreurs.length > 0 && (
        <Avis ton="erreur" mot="Import incomplet." role="alert" testId="gpx-errors">
          <ul>
            {erreurs.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </Avis>
      )}
      {combien > 0 && (
        <button
          type="button"
          className={styles.retoursOk}
          data-testid="gpx-retours-ok"
          onClick={effacer}
        >
          OK
        </button>
      )}
    </div>
  )
}
