import type { ReactNode } from 'react'
import {
  aDesVariantes,
  titresDesTroncons,
  type AvancementDuParcours,
  type ParcoursEnTroncons,
} from '../core/parcoursEnTroncons.ts'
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
  avancement: AvancementDuParcours
  ligne: (itin: Itinerary, titre: string) => ReactNode
}) {
  const nom = nomComplet(parcours)
  const charges = parcours.troncons.length
  const titres = titresDesTroncons(parcours.troncons)
  const compte =
    (affiches.length === charges ? '' : `${String(affiches.length)} sur `) +
    `${String(charges)} tronçons chargés` +
    (aDesVariantes(parcours.troncons) ? ', variantes comprises' : '')
  return (
    <li>
      <details open className={styles.parcours} data-testid="parcours-groupe">
        <summary className="acc-summary">
          <span className={styles.rowMain}>
            <span className={styles.rowName}>{nom}</span>
            <span className={styles.rowFacts}>{compte}</span>
            <span className={styles.rowFacts} data-testid="parcours-avancement">
              {formatKm(avancement.fait)} faits
              {avancement.declare > 0 && `, ${formatKm(avancement.declare)} déclarés`}, reste{' '}
              {formatKm(avancement.reste)}
            </span>
            {/* Le pourcentage est écrit à côté : dans un résumé, qui se lit
                d'un trait comme un bouton, la barre n'ajoute que du bruit. */}
            <span aria-hidden="true">
              <ProgressBalise
                pct={avancement.pct}
                {...(parcours.troncons[0] ? { network: parcours.troncons[0].network } : {})}
                label={`Progression ${nom}`}
              />
            </span>
          </span>
          <span className={styles.rowPct}>{formatPct(avancement.pct)}</span>
        </summary>
        <ol className={styles.list}>
          {affiches.map((itin) => (
            <li key={itin.osmRelationId}>{ligne(itin, titres.get(itin.osmRelationId) ?? '')}</li>
          ))}
        </ol>
      </details>
    </li>
  )
}
