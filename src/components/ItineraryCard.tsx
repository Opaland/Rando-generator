import { appariementDe } from '../core/appariementDe.ts'
import { useAppStore } from '../store/appStore.ts'
import { longueursDeLItineraire } from '../core/longueurAffichee.ts'
import { phraseDeJalon } from '../core/milestones.ts'
import { parSelecteur, parTestId, rendreLeFocusA } from '../lib/focusSuivant.ts'
import { displayName, formatKm, formatPct } from '../lib/format.ts'
import { BaliseReseau } from './BaliseReseau.tsx'
import { BoutonObjectif } from './BoutonObjectif.tsx'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './ItineraryCard.module.css'

/** Fiche de l'itinéraire sélectionné, en surimpression de la carte. */
export function ItineraryCard() {
  const selectedItineraryId = useAppStore((s) => s.selectedItineraryId)
  const detailItineraryId = useAppStore((s) => s.detailItineraryId)
  const itineraries = useAppStore((s) => s.itineraries)
  const seuilBoucle = useAppStore((s) => s.completionPct)
  const customItineraries = useAppStore((s) => s.customItineraries)
  const matching = useAppStore((s) => s.matching)
  const customMatching = useAppStore((s) => s.customMatching)
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  const openItineraryDetail = useAppStore((s) => s.openItineraryDetail)

  // La fiche détail (altimétrie, POI, vue 3D) prend le relais : éviter le
  // doublon d'information avec ce résumé flottant.
  if (selectedItineraryId === null || detailItineraryId !== null) return null
  const itin =
    itineraries.find((i) => i.osmRelationId === selectedItineraryId) ??
    customItineraries.find((i) => i.osmRelationId === selectedItineraryId)
  if (!itin) return null

  const relevantMatching = appariementDe(itin, { matching, customMatching })
  const result = relevantMatching?.results.find(
    (r) => r.itineraryId === selectedItineraryId,
  )
  const pct = result?.pct ?? 0
  // La longueur exacte, comme la liste — pas les échantillons (#564).
  const { total, fait: done } = longueursDeLItineraire(itin, result)

  return (
    <aside
      className={styles.card}
      aria-label={`Fiche de ${displayName(itin)}`}
      data-testid="itinerary-card"
    >
      <header className={styles.header}>
        <BaliseReseau network={itin.network} tag={itin.osmcSymbol} />
        <h2 className={`titre-2 ${styles.name}`}>{displayName(itin)}</h2>
        <button
          type="button"
          className="btn-icon-close"
          aria-label="Fermer la fiche"
          data-testid="itinerary-card-close"
          onClick={() => {
            // La carte part avec sa croix : retour à la ligne de la liste, ou
            // au téléphone à la poignée de la feuille qui la cache.
            rendreLeFocusA(
              parSelecteur(`[data-itineraire="${String(itin.osmRelationId)}"]`),
              parTestId('sheet-handle'),
            )
            selectItinerary(null)
          }}
        >
          ×
        </button>
      </header>
      <div className={styles.resume}>
        {itin.ref && itin.name && <p className={styles.sub}>{itin.name}</p>}
        <div className="avec-portee">
          <p className={styles.pct} data-testid="itinerary-card-pct">
            {formatPct(pct)}
          </p>
          <span className="portee" data-testid="itinerary-card-portee">
            de cet itinéraire
          </span>
        </div>
        <ProgressBalise
          pct={pct}
          network={itin.network}
          label={`Progression ${displayName(itin)}`}
        />
        <p className={styles.detail}>
          {formatKm(done)} parcourus · {formatKm(Math.max(0, total - done))}{' '}
          restants
        </p>
        <p className={styles.milestone} data-testid="itinerary-card-milestone">
          {phraseDeJalon(pct, total, seuilBoucle)}
          </p>
        <BoutonObjectif
          itineraryId={itin.osmRelationId}
          testId="itinerary-card-objectif"
        />
      </div>
      <button
        type="button"
        className={styles.detailLink}
        data-testid="itinerary-card-detail-link"
        onClick={() => {
          openItineraryDetail(itin.osmRelationId)
        }}
      >
        Voir la fiche&nbsp;: relief, imprimer, emporter →
      </button>
    </aside>
  )
}
