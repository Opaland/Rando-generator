import {
  effortEstime,
  libelleEffort,
  LIBELLE_REGLE_ESTIMATION,
  type ItineraryFacts,
} from '../core/discovery.ts'
import { estUnReseauDeSentiers, LIBELLE_RESEAU_DE_SENTIERS } from '../core/network.ts'
import type { Itinerary } from '../core/types.ts'
import { formatDenivele, formatDuration } from '../lib/format.ts'
import styles from './ItineraryList.module.css'

/** « 320 m » ou « 1,2 km » — la précision au mètre n'aide personne ici. */
function formatDetourCourt(metres: number): string {
  if (metres < 1_000) return `${String(Math.round(metres / 10) * 10)} m`
  return `${(metres / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
}

/**
 * Ce qu'une ligne de la liste dit d'un itinéraire sous son nom : durée,
 * dénivelé, forme, eau, effort — ou, pour un réseau de sentiers, qu'il en
 * est un (#911). Sorti d'`ItineraryList.tsx` le 27/12, qui passait son
 * plafond avec la ligne du réseau.
 */
export function FaitsDeLaLigne({
  itin,
  facts,
  eau,
}: {
  itin: Itinerary
  facts: ItineraryFacts | undefined
  /** Détour jusqu'au point d'eau le plus proche, en mètres, s'il est connu. */
  eau: number | null | undefined
}) {
  // On ne « fait » pas un réseau en 391 heures : ni durée ni effort.
  if (estUnReseauDeSentiers(itin)) {
    return (
      <span className={styles.rowFacts} data-testid="itineraire-reseau">
        {LIBELLE_RESEAU_DE_SENTIERS}
      </span>
    )
  }
  if (!facts) return null
  return (
    <span className={styles.rowFacts}>
      <span
        title={
          facts.minutesSource === 'estimated'
            ? `Durée estimée : ${LIBELLE_REGLE_ESTIMATION}`
            : 'Durée annoncée par la source'
        }
      >
        {facts.minutesSource === 'estimated' ? '≈ ' : ''}
        {formatDuration(facts.minutes)}
      </span>
      {facts.gainMeters !== null && <span> · {formatDenivele(facts.gainMeters)}</span>}
      {facts.shape === 'loop' && <span> · boucle</span>}
      {/*
        Le détour du point d'eau le plus proche (issue #156), et non un
        booléen « avec de l'eau ». Un booléen serait une promesse ; une
        distance dit ce qu'on a trouvé et où, et laisse la personne décider.

        Rien n'est affiché quand rien n'a été trouvé : écrire « pas d'eau »
        affirmerait le terrain à partir d'une absence dans OpenStreetMap.
        C'est la même règle que le « non renseigné » des sources dans la
        fiche.
      */}
      {eau !== null && eau !== undefined && (
        <span title="Détour aller-retour depuis le tracé, à vol d’oiseau">
          {' · '}eau à {formatDetourCourt(eau)}
        </span>
      )}
      {/*
        L'effort qualifié (issue #156) : « 420 m D+ » ne dit pas « facile » à
        qui débute. Le mot est posé à côté des chiffres, pas à leur place —
        celui qui sait les lire ne perd rien.
      */}
      <span className={styles.effort} data-testid="itineraire-effort" title={libelleEffort(facts)}>
        {' · '}
        {effortEstime(facts)}
      </span>
    </span>
  )
}
