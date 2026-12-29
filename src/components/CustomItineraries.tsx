import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { formatKm, formatPct } from '../lib/format.ts'
import { attributionDe } from '../core/gpxExport.ts'
import { ProgressBalise } from './ProgressBalise.tsx'
import { ConfirmDeleteButton } from './ConfirmDeleteButton.tsx'
import { Avis } from './Avis.tsx'
import { AvisDuMessage } from './AvisDuMessage.tsx'
import styles from './CustomItineraries.module.css'

const SUCCESS_TIMEOUT_MS = 4000

/**
 * Itinéraires créés par l'utilisateur : un GPX importé comme parcours *à
 * suivre* (et non comme trace parcourue). Complétion calculée à part.
 */
export function CustomItineraries() {
  const customItineraries = useAppStore((s) => s.customItineraries)
  const customMatching = useAppStore((s) => s.customMatching)
  const selectedItineraryId = useAppStore((s) => s.selectedItineraryId)
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  const importCustomGpx = useAppStore((s) => s.importCustomGpx)
  const removeCustomItinerary = useAppStore((s) => s.removeCustomItinerary)
  const toggleDrawMode = useAppStore((s) => s.toggleDrawMode)
  // Tracer n'a de sens qu'avec un réseau affiché à suivre.
  const hasNetwork = useAppStore(
    (s) => s.itineraries.length > 0 || s.customItineraries.length > 0,
  )
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [importing, setImporting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current)
    },
    [],
  )

  const resultById = useMemo(
    () =>
      new Map((customMatching?.results ?? []).map((r) => [r.itineraryId, r])),
    [customMatching],
  )

  const runImport = async (files: File[]) => {
    setImporting(true)
    setSuccessMsg(null)
    // Compter les itinéraires ajoutés, et non les fichiers moins les
    // erreurs : un GeoJSON en décrit plusieurs, et un fichier peut être
    // importé tout en signalant quelque chose.
    const avant = useAppStore.getState().customItineraries.length
    await importCustomGpx(files)
    setImporting(false)
    const imported = useAppStore.getState().customItineraries.length - avant
    if (imported > 0) {
      setSuccessMsg(
        imported === 1
          ? '1 itinéraire ajouté.'
          : `${imported} itinéraires ajoutés.`,
      )
      if (successTimer.current) clearTimeout(successTimer.current)
      successTimer.current = setTimeout(() => {
        setSuccessMsg(null)
      }, SUCCESS_TIMEOUT_MS)
    }
  }

  return (
    <details className={styles.section} open>
      <summary className="acc-summary">
        <h2 id="custom-title" className="titre-2">
          Mes itinéraires
        </h2>
      </summary>
      <p className={styles.hint}>
        Importez un parcours <strong>à faire</strong> (cartoguide, Visorando,
        tracé maison…) et suivez votre progression dessus. Il est rangé dans
        ce navigateur&nbsp;; ouvrir sa fiche envoie sa forme à l’IGN pour
        l’altitude et à Overpass pour les points d’intérêt — le détail est
        dans «&nbsp;À propos&nbsp;».
      </p>
      <p className={styles.hint}>
        GPX, FIT et TCX pour un parcours ; <strong>GeoJSON</strong> pour un jeu
        entier — le PDIPR d’un département, par exemple : téléchargez-le chez
        le producteur, déposez-le ici, chaque sentier devient un itinéraire à
        compléter.
      </p>
      <div className={styles.addRow}>
        <button
          type="button"
          className="btn-primary"
          data-testid="custom-browse"
          onClick={() => inputRef.current?.click()}
        >
          Ajouter un itinéraire
        </button>
        <button
          type="button"
          className="btn-secondary"
          data-testid="custom-draw"
          disabled={!hasNetwork}
          aria-describedby={hasNetwork ? undefined : 'tracer-pourquoi'}
          onClick={toggleDrawMode}
        >
          Tracer sur la carte
        </button>
      </div>
      {!hasNetwork && (
        <p id="tracer-pourquoi" className={styles.hint} data-testid="tracer-pourquoi">
          Pour tracer, il faut d’abord qu’une zone affiche ses chemins&nbsp;: le tracé les suit.
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".gpx,.fit,.tcx,.gz,.geojson,.json,application/gpx+xml,application/gzip,application/geo+json"
        multiple
        hidden
        data-testid="custom-input"
        onChange={(event) => {
          const files = event.target.files
          if (files && files.length > 0) {
            void runImport(Array.from(files))
          }
          event.target.value = ''
        }}
      />

      {importing && (
        <Avis ton="attente" mot="Import en cours…" role="status" testId="custom-importing" />
      )}

      {successMsg && (
        <AvisDuMessage
          ton="neutre"
          message={successMsg}
          defaut="Import terminé."
          className={styles.success}
          role="status"
          live="polite"
          testId="custom-import-success"
        />
      )}

      {customItineraries.length > 0 && (
        <ul className={styles.list} data-testid="custom-list">
          {customItineraries.map((itin) => {
            const result = resultById.get(itin.osmRelationId)
            const pct = result?.pct ?? 0
            const selected = selectedItineraryId === itin.osmRelationId
            const name = itin.name ?? 'Itinéraire perso'
            // Issue #541 — Léa : un PDIPR importé se confondait avec un
            // tracé personnel sans source, nulle part dans cette liste.
            // L'attribution existait déjà (#87, portée jusqu'au GPX) ;
            // elle manquait ici, le seul endroit où la distinction compte
            // avant d'exporter quoi que ce soit.
            const source = attributionDe(itin)
            return (
              <li key={itin.osmRelationId} className={styles.item}>
                <button
                  type="button"
                  className={selected ? styles.rowSelected : styles.row}
                  aria-pressed={selected}
                  onClick={() => {
                    selectItinerary(selected ? null : itin.osmRelationId)
                  }}
                >
                  <span className={styles.nameCol}>
                    <span className={styles.name}>{name}</span>
                  </span>
                  <ProgressBalise
                    pct={pct}
                    network="PERSO"
                    label={`Progression ${name}`}
                  />
                  <span className={styles.stats}>
                    <span className={styles.pct}>{formatPct(pct)}</span>
                    <span className={styles.km}>{formatKm(itin.totalMeters)}</span>
                  </span>
                  {source && (
                    <span className={styles.source} data-testid="custom-source">
                      Source : {source.author}
                    </span>
                  )}
                </button>
                <ConfirmDeleteButton
                  label={`Supprimer l’itinéraire ${name}`}
                  onConfirm={() => void removeCustomItinerary(itin.osmRelationId)}
                />
              </li>
            )
          })}
        </ul>
      )}
    </details>
  )
}
