import { useMemo, useState } from 'react'
import { portionQuiAvanceLePlus } from '../core/portion.ts'
import type { Itinerary, Sample } from '../core/types.ts'
import { formatKm, formatPct } from '../lib/format.ts'
import { useAppStore } from '../store/appStore.ts'
import styles from './Objectifs.module.css'

/**
 * Distances proposées. Un choix de présentation (CLAUDE.md §2) : ce qui est
 * compté ne change pas, seulement les longueurs qu'on peut demander. Un champ
 * libre a été écarté : quatre boutons suffisent au doigt.
 */
const DISTANCES_KM = [5, 10, 15, 20]

/** « Quelle portion faire pour avancer le plus » sur un objectif (#802). */
export function SortieQuiAvance({
  itineraire,
  samples,
}: {
  itineraire: Itinerary
  samples: Sample[]
}) {
  const [km, setKm] = useState(10)
  const [traversee, setTraversee] = useState(false)
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  const focusOn = useAppStore((s) => s.focusOn)
  const id = itineraire.osmRelationId
  const portion = useMemo(
    () =>
      portionQuiAvanceLePlus(itineraire, samples, {
        distanceMetres: km * 1_000,
        traversee,
      }),
    [itineraire, samples, km, traversee],
  )
  if (!portion) return null
  const aller = (point: [number, number]) => {
    selectItinerary(id)
    focusOn(point)
  }
  return (
    <div className={styles.sortie} data-testid={`objectif-sortie-${id}`}>
      <p className={styles.reglages}>
        <label>
          Marcher{' '}
          <select
            value={km}
            data-testid={`objectif-sortie-distance-${id}`}
            onChange={(e) => {
              setKm(Number(e.target.value))
            }}
          >
            {DISTANCES_KM.map((d) => (
              <option key={d} value={d}>
                {d} km
              </option>
            ))}
          </select>
        </label>
        <label>
          <select
            aria-label="Forme de la sortie"
            value={traversee ? 'traversee' : 'aller-retour'}
            data-testid={`objectif-sortie-forme-${id}`}
            onChange={(e) => {
              setTraversee(e.target.value === 'traversee')
            }}
          >
            <option value="aller-retour">en aller-retour</option>
            <option value="traversee">en traversée</option>
          </select>
        </label>
      </p>
      <p data-testid={`objectif-sortie-gain-${id}`}>
        Le plus à gagner : <strong>{formatKm(portion.gagnesMetres)}</strong>{' '}
        nouveaux, soit +{formatPct(portion.gagnePct)}, en{' '}
        {formatKm(portion.marcheMetres)} de marche.
      </p>
      {portion.ferme && (
        <p data-testid={`objectif-sortie-ferme-${id}`}>
          <strong>Elle passe par un tronçon marqué fermé dans OpenStreetMap.</strong>
        </p>
      )}
      <p className={styles.reglages}>
        <button
          type="button"
          className={styles.troncon}
          data-testid={`objectif-sortie-depart-${id}`}
          onClick={() => {
            aller(portion.depart)
          }}
        >
          Voir le départ
        </button>
        {traversee && (
          <button
            type="button"
            className={styles.troncon}
            onClick={() => {
              aller(portion.arrivee)
            }}
          >
            Voir l’arrivée
          </button>
        )}
      </p>
    </div>
  )
}
