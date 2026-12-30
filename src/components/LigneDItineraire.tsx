import { memo } from 'react'
import type { ItineraryFacts } from '../core/discovery.ts'
import { isCompleted, phraseBoucle } from '../core/milestones.ts'
import type { Itinerary } from '../core/types.ts'
import { formatKm, formatPct } from '../lib/format.ts'
import { TRACE_INCOMPLET, TRACE_INCOMPLET_EXPLIQUE } from '../lib/signesDeLaListe.ts'
import { BaliseReseau } from './BaliseReseau.tsx'
import { FaitsDeLaLigne } from './FaitsDeLaLigne.tsx'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './ItineraryList.module.css'

/**
 * Une ligne de la liste, seule ou dans son parcours (#912). Sortie
 * d'`ItineraryList.tsx` le 27/12, quand elle a eu deux endroits où paraître.
 *
 * Son titre lui est donné : dans son parcours, elle se nomme par ses villes
 * — douze lignes « GR 70 » sous un titre « GR 70 » ne diraient rien.
 *
 * Mémoïsée (#1127) : la Savoie en a 535, et chaque lettre tapée dans le
 * filtre, chaque sélection les redessinait toutes.
 */
export const LigneDItineraire = memo(function LigneDItineraire({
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
      {/*
        La balise réelle, dessinée, dans la ligne (#290, volet 2) : la carte
        peint le réseau, et 58 % des relations comparables y contredisaient
        l'arbre (mesure du 30/08). Décision de Cédric du 27/10 : la carte
        garde la taxonomie, la balise se montre ici sans ouvrir la fiche.
      */}
      <BaliseReseau
        network={itin.network}
        tag={itin.osmcSymbol}
        testId="balise-ligne"
        empilee
      />
      <span className={styles.rowMain}>
        <span className={styles.rowName}>
          {titre}
          {troue && (
            <span
              className={styles.gap}
              role="img"
              aria-label={TRACE_INCOMPLET}
              title={TRACE_INCOMPLET_EXPLIQUE}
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
            déclaré fait, sans enregistrement GPS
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
            <span title={phraseBoucle(seuilBoucle)}>
              {' '}
              ✓
            </span>
          )}
        </span>
        <span className={styles.rowKm}>{formatKm(itin.totalMeters)}</span>
      </span>
    </button>
  )
})
