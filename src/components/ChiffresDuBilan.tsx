import { useMemo } from 'react'
import { historyStats } from '../core/history.ts'
import { formatKm } from '../lib/format.ts'
import type { Track } from '../core/types.ts'
import styles from './Dashboard.module.css'

/**
 * Les deux chiffres en tête du tableau de bord : la distance de toutes les
 * sorties, puis le pourcentage mesuré de la zone (#918).
 *
 * Après 340 km en 40 sorties sur un département entier, le plus gros chiffre
 * de l'écran était « 1,5 % de la zone ». Juste, mais il répondait à « quelle
 * part de la zone ? » quand la personne demande « qu'ai-je fait ? ».
 *
 * Tranché au jugement le 26/12, parmi trois pistes (§2 — c'est de la
 * présentation, rien n'est calculé autrement) :
 *
 * - la distance de toutes les sorties : retenu. C'est la somme que « Mes
 *   sorties » affiche déjà (`historyStats`), sorties hors zone comprises —
 *   elle ne dépend pas de la zone choisie ;
 * - les kilomètres comptés sur les itinéraires balisés : écarté, il redit
 *   le pourcentage dans une autre unité ;
 * - le pourcentage seul : c'était l'existant.
 *
 * « en 40 sorties », et pas « marchés » : cette somme ne sait pas ce qui a
 * été marché. Elle prend toute la trace — le trajet en voiture enregistré
 * avant le départ, une sortie à vélo — là où l'appariement écarte ce qui
 * va trop vite (relecture du lot).
 *
 * Le pourcentage **mesuré** garde sa place et sa promesse (#158) : il
 * suit, un cran plus petit. Sans sortie, il reste seul et grand — un
 * « 0 km » en tête ne dirait que l'absence.
 */
export function ChiffresDuBilan({
  tracks,
  pct,
  periode = null,
}: {
  tracks: Track[]
  pct: string
  /** « en 2026 » (#803), ou `null` depuis toujours. */
  periode?: string | null | undefined
}) {
  const stats = useMemo(() => historyStats(tracks), [tracks])
  const aDesSorties = stats.count > 0
  return (
    <>
      {aDesSorties && (
        <p className={`avec-portee ${styles.marche}`} data-testid="global-marche">
          <span className={styles.bigPct} data-testid="global-marche-chiffre">
            {formatKm(stats.distanceMeters)}
          </span>{' '}
          <span className="portee">
            en {stats.count} sortie{stats.count > 1 ? 's' : ''}
          </span>
        </p>
      )}
      <div className="avec-portee">
        <p
          className={aDesSorties ? styles.secondPct : styles.bigPct}
          data-testid="global-pct"
        >
          {pct}
        </p>
        <span className="portee" data-testid="global-portee">
          de la zone{periode === null ? '' : ` ${periode}`}
        </span>
      </div>
    </>
  )
}
