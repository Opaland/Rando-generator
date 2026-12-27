import type { ItineraryFacts } from '../core/discovery.ts'
import { isCompleted } from '../core/milestones.ts'
import type { Itinerary } from '../core/types.ts'
import { formatKm, formatPct } from '../lib/format.ts'
import { NETWORK_BADGES } from '../lib/networkDisplay.ts'
import { BalisePeinte } from './BalisePeinte.tsx'
import { FaitsDeLaLigne } from './FaitsDeLaLigne.tsx'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './ItineraryList.module.css'

/**
 * Une ligne de la liste, seule ou dans son parcours (#912). Sortie
 * d'`ItineraryList.tsx` le 27/12, quand elle a eu deux endroits où paraître.
 *
 * Son titre lui est donné : dans son parcours, elle se nomme par ses villes
 * — douze lignes « GR 70 » sous un titre « GR 70 » ne diraient rien.
 */
export function LigneDItineraire({
  itin,
  pct,
  facts,
  eau,
  troue,
  selected,
  seuilBoucle,
  declare,
  titre,
  onSelect,
}: {
  itin: Itinerary
  pct: number
  facts: ItineraryFacts | undefined
  /** Détour jusqu'au point d'eau le plus proche, en mètres, s'il est connu. */
  eau: number | null | undefined
  /** Le tracé a des trous dans OpenStreetMap. */
  troue: boolean
  selected: boolean
  seuilBoucle: number
  /** Coché « je l'ai déjà fait », sans trace (#158). */
  declare: boolean
  titre: string
  onSelect: (id: number | null) => void
}) {
  const sousTitre = itin.name !== titre ? itin.name : null
  return (
    <button
      type="button"
      className={selected ? styles.rowSelected : styles.row}
      aria-pressed={selected}
      // Où revient le focus quand sa fiche se ferme (#568).
      data-itineraire={itin.osmRelationId}
      onClick={() => {
        onSelect(selected ? null : itin.osmRelationId)
      }}
    >
      <span
        className={`${styles.badge} ${styles[itin.network]}`}
        data-reseau={itin.network}
      >
        {NETWORK_BADGES[itin.network]}
      </span>
      <span className={styles.rowMain}>
        <span className={styles.rowName}>
          {/*
            La balise réelle, dessinée, dans la ligne (#290, volet 2) : la
            carte peint le réseau, et 58 % des relations comparables y
            contredisaient l'arbre (mesure du 30/08). Décision de Cédric du
            27/10 : la carte garde la taxonomie, la balise se montre ici sans
            ouvrir la fiche. Rien quand on ne sait pas la dessiner.
          */}
          <BalisePeinte tag={itin.osmcSymbol ?? undefined} testId="balise-ligne" />
          {titre}
          {troue && (
            <span
              className={styles.gap}
              role="img"
              aria-label="Tracé incomplet dans OpenStreetMap"
              title="Tracé incomplet dans OpenStreetMap : la progression ne porte que sur les tronçons présents"
            >
              {' '}
              ⚠
            </span>
          )}
        </span>
        {sousTitre && <span className={styles.rowSub}>{sousTitre}</span>}
        <FaitsDeLaLigne itin={itin} facts={facts} eau={eau} />
        {/* En toutes lettres, et pas un « ✓ » : la coche dit « bouclé »,
            mesuré. Rien quand les traces le bouclent déjà. */}
        {declare && !isCompleted(pct, seuilBoucle) && (
          <span className={styles.rowFacts} data-testid="ligne-declaree">
            déclaré fait, sans trace
          </span>
        )}
        <ProgressBalise
          pct={pct}
          network={itin.network}
          label={`Progression ${titre}`}
        />
      </span>
      <span className={styles.rowStats}>
        <span className={styles.rowPct}>
          {formatPct(pct)}
          {isCompleted(pct, seuilBoucle) && (
            <span
              className={styles.done}
              title={`Itinéraire bouclé (au moins ${seuilBoucle} % parcourus)`}
            >
              {' '}
              ✓
            </span>
          )}
        </span>
        <span className={styles.rowKm}>{formatKm(itin.totalMeters)}</span>
      </span>
    </button>
  )
}
