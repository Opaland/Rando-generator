import type { ReactNode } from 'react'
import type { ParcoursEnTroncons } from '../core/parcoursEnTroncons.ts'
import type { Itinerary } from '../core/types.ts'
import { formatKm, formatPct, nomComplet } from '../lib/format.ts'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './ItineraryList.module.css'

/**
 * Un long parcours dans la liste : son nom, ce qu'on en a fait, ce qu'il en
 * reste, et ses tronçons dans l'ordre de la marche (#912).
 *
 * **Déplié d'emblée** : la liste n'est pas plus longue qu'avant, et ce qui
 * est replié par défaut est ce qu'on ne trouve pas. On le replie pour
 * passer au suivant.
 *
 * « chargés » n'est pas une précaution de style : dans un département, un GR
 * n'a que ses tronçons d'ici, et le total affiché n'est pas celui du GR.
 */
export function ParcoursDansLaListe({
  parcours,
  affiches,
  avancement,
  ligne,
}: {
  parcours: ParcoursEnTroncons
  /** Ceux de ses tronçons que les filtres laissent passer. */
  affiches: Itinerary[]
  avancement: { total: number; fait: number; pct: number }
  ligne: (itin: Itinerary) => ReactNode
}) {
  const nom = nomComplet(parcours)
  const charges = parcours.troncons.length
  const compte =
    affiches.length === charges
      ? `${String(charges)} tronçons chargés`
      : `${String(affiches.length)} sur ${String(charges)} tronçons chargés`
  return (
    <li>
      <details open className={styles.parcours} data-testid="parcours-groupe">
        <summary className="acc-summary">
          <span className={styles.rowMain}>
            <span className={styles.rowName}>{nom}</span>
            <span className={styles.rowFacts}>{compte}</span>
            <span className={styles.rowFacts} data-testid="parcours-avancement">
              {formatKm(avancement.fait)} faits, reste{' '}
              {formatKm(avancement.total - avancement.fait)}
            </span>
            <ProgressBalise
              pct={avancement.pct}
              {...(parcours.troncons[0] ? { network: parcours.troncons[0].network } : {})}
              label={`Progression ${nom}`}
            />
          </span>
          <span className={styles.rowPct}>{formatPct(avancement.pct)}</span>
        </summary>
        <ol className={styles.list}>
          {affiches.map((itin) => (
            <li key={itin.osmRelationId}>{ligne(itin)}</li>
          ))}
        </ol>
      </details>
    </li>
  )
}
