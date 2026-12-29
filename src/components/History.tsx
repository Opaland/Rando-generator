import { useMemo } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { largestWalkedRun } from '../core/connected.ts'
import {
  historyStats,
  monthLabel,
  monthlyBuckets,
  reperesHistogramme,
} from '../core/history.ts'
import { formatDenivele, formatKm } from '../lib/format.ts'
import { BilanDeSaison } from './BilanDeSaison.tsx'
import { QuestionsClaude } from './QuestionsClaude.tsx'
import styles from './History.module.css'

/** Un an de recul : au-delà, les barres deviennent illisibles. */
const MAX_MOIS = 12

const CHART_HEIGHT = 70

/**
 * « Mes sorties » : ce que le tableau de bord ne montre pas — le rythme.
 * Les traces portaient déjà une date, elle n'était affichée nulle part.
 */
export function History() {
  const tracks = useAppStore((s) => s.tracks)
  const itineraries = useAppStore((s) => s.itineraries)
  const samples = useAppStore((s) => s.matching?.samples)

  // Le pourcentage dit combien on a parcouru ; il ne dit pas si on l'a fait
  // d'un seul tenant. C'est une mesure plus exigeante, et elle se calcule
  // sur ce qu'on a déjà (issue #91).
  const enchainement = useMemo(
    () => largestWalkedRun(itineraries, samples ?? []),
    [itineraries, samples],
  )

  const { stats, buckets } = useMemo(
    () => ({
      stats: historyStats(tracks),
      buckets: monthlyBuckets(tracks).slice(-MAX_MOIS),
    }),
    [tracks],
  )

  if (stats.count === 0) return null

  const maxDistance = Math.max(...buckets.map((b) => b.distanceMeters), 1)
  // La légende écrite : ce que l'histogramme compte, et de quoi lire une
  // barre. Le formulation change à un seul mois parce que « plus haut »
  // n'a pas de sens quand il n'y a rien à dépasser (issue #503).
  const reperes = reperesHistogramme(buckets)
  const echelle =
    reperes.moisLePlusHaut === null
      ? null
      : reperes.moisRenseignes > 1
        ? `plus haut : ${monthLabel(reperes.moisLePlusHaut)}, ${formatKm(reperes.metresLePlusHaut)}`
        : `${monthLabel(reperes.moisLePlusHaut)} : ${formatKm(reperes.metresLePlusHaut)}`
  const resume = buckets
    .filter((b) => b.count > 0)
    .map((b) => `${monthLabel(b.month)} : ${formatKm(b.distanceMeters)}`)
    .join(' ; ')

  return (
    <details className={styles.section} data-testid="history" open>
      <summary className="acc-summary">
        <h2 className="titre-2">Mes sorties</h2>
      </summary>

      <p className={styles.totals} data-testid="history-totals">
        <strong>
          {stats.count} sortie{stats.count > 1 ? 's' : ''}
        </strong>{' '}
        · {formatKm(stats.distanceMeters)}
        {stats.elevationGain > 0 &&
          ` · ${formatDenivele(stats.elevationGain)}`}
      </p>

      {enchainement.meters > 0 && (
        <p className={styles.totals} data-testid="history-run">
          Plus long enchaînement d’un seul tenant :{' '}
          <strong>{formatKm(enchainement.meters)}</strong> sur{' '}
          {enchainement.wayIds.length} tronçon
          {enchainement.wayIds.length > 1 ? 's' : ''} qui se suivent.
        </p>
      )}

      {buckets.length > 0 && (
        <div className={styles.chart} data-testid="history-chart">
          <p className={styles.legende} data-testid="history-chart-legende">
            Distance par mois{echelle === null ? '' : ` · ${echelle}`}
          </p>
          {/* Un seul mois ne se compare à rien : la légende suffit (#1022). */}
          {buckets.length > 1 && (
            <>
              <svg
                viewBox={`0 0 ${buckets.length * 10} ${CHART_HEIGHT}`}
                preserveAspectRatio="none"
                className={styles.svg}
                role="img"
                aria-label={`Distance par mois — ${resume || 'aucune sortie datée'}`}
              >
                {buckets.map((bucket, index) => {
                  const hauteur =
                    (bucket.distanceMeters / maxDistance) * (CHART_HEIGHT - 4)
                  return (
                    <rect
                      key={bucket.month}
                      x={index * 10 + 1.5}
                      y={CHART_HEIGHT - hauteur}
                      width={7}
                      height={Math.max(hauteur, bucket.count > 0 ? 2 : 0)}
                      className={styles.bar}
                    />
                  )
                })}
              </svg>
              <p className={styles.axis}>
                <span>{monthLabel((buckets[0] as { month: string }).month)}</span>
                <span>
                  {monthLabel(
                    (buckets[buckets.length - 1] as { month: string }).month,
                  )}
                </span>
              </p>
            </>
          )}
        </div>
      )}

      {stats.undatedCount > 0 && (
        <p className={styles.hint}>
          {stats.undatedCount} trace{stats.undatedCount > 1 ? 's' : ''} sans
          date : comptée{stats.undatedCount > 1 ? 's' : ''} dans les totaux,
          absente{stats.undatedCount > 1 ? 's' : ''} du graphique.
        </p>
      )}
      <BilanDeSaison />
      <QuestionsClaude />
    </details>
  )
}
