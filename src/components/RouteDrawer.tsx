import { useState } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { parTestId, rendreLeFocusAuDepart } from '../lib/focusSuivant.ts'
import { polylineLengthMeters } from '../core/sampling.ts'
import { formatDenivele, formatKm } from '../lib/format.ts'
import { AideClavierDuTrace } from './AideClavierDuTrace.tsx'
import { AvisDuMessage } from './AvisDuMessage.tsx'
import { ConsigneDuTrace } from './ConsigneDuTrace.tsx'
import styles from './RouteDrawer.module.css'

/**
 * Panneau du mode « tracer un itinéraire » : chaque clic sur la carte, ou
 * Entrée au clavier, pose une étape accrochée au sentier le plus proche, et
 * le tracé suit les chemins affichés entre les étapes (plus court chemin,
 * cf. core/routing.ts).
 */
export function RouteDrawer() {
  const drawMode = useAppStore((s) => s.drawMode)
  const drawPath = useAppStore((s) => s.drawPath)
  const drawWaypoints = useAppStore((s) => s.drawWaypoints)
  const drawError = useAppStore((s) => s.drawError)
  const toggleDrawMode = useAppStore((s) => s.toggleDrawMode)
  const undoDrawPoint = useAppStore((s) => s.undoDrawPoint)
  const saveDrawnItinerary = useAppStore((s) => s.saveDrawnItinerary)
  const allerRetourTrace = useAppStore((s) => s.allerRetourTrace)
  const bouclerTrace = useAppStore((s) => s.bouclerTrace)
  const estimerDeniveleTrace = useAppStore((s) => s.estimerDeniveleTrace)
  const drawGainMeters = useAppStore((s) => s.drawGainMeters)
  const drawGainLoading = useAppStore((s) => s.drawGainLoading)
  const [name, setName] = useState('')

  if (!drawMode) return null

  const meters = polylineLengthMeters(drawPath)
  const canSave = drawPath.length >= 2

  return (
    <aside
      className={styles.panel}
      aria-label="Tracer un itinéraire"
      data-testid="route-drawer"
      // « × » ou « Enregistrer » : le panneau part avec le bouton. Le focus
      // revient à « Tracer sur la carte », ou au téléphone, où le tracé a
      // replié la feuille, à la poignée qui la rouvre (#752, revue du 09/12).
      onClickCapture={() => {
        rendreLeFocusAuDepart(parTestId('custom-draw'), parTestId('sheet-handle'))
      }}
    >
      <header className={styles.header}>
        <h3 className={`titre-1 ${styles.title}`}>Tracer un itinéraire</h3>
        <button
          type="button"
          className="btn-icon-close"
          aria-label="Quitter le mode tracé"
          data-testid="route-drawer-close"
          onClick={toggleDrawMode}
        >
          ×
        </button>
      </header>

      <ConsigneDuTrace />

      {/* Annoncé : au clavier, le focus est sur la carte quand il change (#758). */}
      <p className={styles.stats} role="status" data-testid="route-drawer-stats">
        {drawWaypoints.length} étape{drawWaypoints.length > 1 ? 's' : ''}
        {canSave && ` · ${formatKm(meters)}`}
        {drawGainMeters !== null && ` · ${formatDenivele(drawGainMeters)}`}
      </p>

      {drawError && (
        <AvisDuMessage
          ton="erreur"
          message={drawError}
          defaut="Tracé impossible."
          className={styles.error}
          role="alert"
          testId="route-drawer-error"
        />
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className="btn-secondary"
          data-testid="route-drawer-undo"
          disabled={drawWaypoints.length === 0}
          onClick={undoDrawPoint}
        >
          Annuler la dernière étape
        </button>
        {/*
          Les deux formes de sortie les plus courantes depuis un parking
          (issue #137). Les recliquer à l'envers point par point est un
          travail que la machine fait mieux.
        */}
        <button
          type="button"
          className="btn-secondary"
          data-testid="route-drawer-aller-retour"
          disabled={drawWaypoints.length < 2}
          title="Revenir au départ par le même chemin"
          onClick={allerRetourTrace}
        >
          Aller-retour
        </button>
        <button
          type="button"
          className="btn-secondary"
          data-testid="route-drawer-boucler"
          disabled={drawWaypoints.length < 3}
          title="Rentrer au départ par les chemins"
          onClick={bouclerTrace}
        >
          Fermer la boucle
        </button>
        {/*
          Le dénivelé se demande, il ne se calcule pas à chaque clic : un
          tracé de vingt étapes ferait vingt requêtes pour un chiffre qui
          n'intéresse qu'à la fin.
        */}
        <button
          type="button"
          className="btn-secondary"
          data-testid="route-drawer-denivele"
          disabled={!canSave || drawGainLoading}
          onClick={() => void estimerDeniveleTrace()}
        >
          {drawGainLoading ? 'Mesure du relief…' : 'Estimer le D+'}
        </button>
      </div>

      <label className={styles.nameLabel} htmlFor="route-name">
        Nom de l’itinéraire
      </label>
      <div className={styles.saveRow}>
        <input
          id="route-name"
          type="text"
          className={styles.nameInput}
          placeholder="ex. Boucle du Crêt"
          data-testid="route-drawer-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
          }}
        />
        <button
          type="button"
          className="btn-primary"
          data-testid="route-drawer-save"
          disabled={!canSave}
          onClick={() => {
            void saveDrawnItinerary(name).then(() => {
              // Refusé, le panneau reste ouvert : le nom aussi (#1151).
              if (!useAppStore.getState().drawMode) setName('')
            })
          }}
        >
          Enregistrer
        </button>
      </div>
      <p className={styles.note}>
        L’itinéraire est ajouté à « Mes itinéraires » et sa progression est
        calculée comme pour un GR.
      </p>
      {/* En dernier : plus haut, elle poussait « Enregistrer » hors du panneau
          en gros texte (#570, 3). */}
      <AideClavierDuTrace />
    </aside>
  )
}
