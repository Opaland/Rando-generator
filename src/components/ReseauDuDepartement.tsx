import { useAppStore } from '../store/appStore.ts'
import { useFondParcouru } from '../store/comptageDuFond.ts'
import { formatKm, formatPct } from '../lib/format.ts'
import styles from './Dashboard.module.css'

/**
 * Le réseau du Département, compté à part (#909).
 *
 * Affiché seulement quand il y a quelque chose à dire : sans trace dessus,
 * la ligne n'apprendrait rien et ajouterait un zéro de plus à lire (#172).
 *
 * « Réseau du Département », sans « balisé » : tous les producteurs ne
 * disent pas que leur réseau l'est (#857).
 *
 * Hors de `Dashboard.tsx`, qui est à son plafond de lignes
 * (`plafondDesComposants.test.ts`) ; les styles restent ceux du tableau de
 * bord, dont ce bloc est une ligne.
 */
export function ReseauDuDepartement() {
  const fond = useFondParcouru()
  // Pendant qu'une autre zone charge, le réseau peint est déjà le sien
  // (#700) : son compte ne se lit pas sous le titre de la zone d'avant.
  const autreZoneEnRoute = useAppStore((s) => s.zoneLoading)
  if (fond.doneMeters <= 0 || autreZoneEnRoute) return null
  return (
    <div className={styles.fond} data-testid="reseau-du-departement">
      <h3 className={`titre-3 ${styles.subtitle}`}>Réseau du Département</h3>
      <p className={styles.fondChiffre} data-testid="reseau-du-departement-km">
        <strong>{formatKm(fond.doneMeters)}</strong> parcourus sur{' '}
        {formatKm(fond.totalMeters)} · {formatPct(fond.pct)}
      </p>
      <p className={styles.fondMention}>
        Compté à part : ces chemins viennent du Département, sans nom
        d’itinéraire, et n’entrent pas dans le pourcentage de la zone. Sur la
        carte, ce que vous en avez parcouru est le trait foncé.
      </p>
    </div>
  )
}
