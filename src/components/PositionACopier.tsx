import { useState } from 'react'
import { formatAccuracy, positionAncienne } from '../core/geolocation.ts'
import { useAppStore } from '../store/appStore.ts'
import styles from './ItineraryDetail.module.css'

/**
 * Où l'on est, à recopier dans un signalement (#800) : Suricate demande de
 * placer un point, et n'accepte rien dans son adresse.
 *
 * Le presse-papiers peut être refusé. La réponse redonne donc les coordonnées,
 * figées à l'instant de la touche : celles d'au-dessus suivent le GPS et
 * changeraient sous le doigt qui les sélectionne. Cinq décimales, un
 * mètre : au-delà, on écrirait plus précis que le GPS.
 */
export function PositionACopier() {
  const position = useAppStore((s) => (s.geoWatching ? s.userPosition : null))
  const ancienne = useAppStore(positionAncienne)
  const [etat, setEtat] = useState<{ texte: string; copie: boolean } | null>(null)
  if (!position) {
    return (
      <p className={styles.hint} data-testid="position-a-copier">
        Sur place, touchez «&nbsp;Ma position&nbsp;» sur la carte&nbsp;: vos coordonnées
        s’afficheront ici, à recopier dans le formulaire.
      </p>
    )
  }
  const texte = `${position.lat.toFixed(5)}, ${position.lon.toFixed(5)}`
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte)
      setEtat({ texte, copie: true })
    } catch {
      setEtat({ texte, copie: false })
    }
  }
  return (
    <p className={styles.hint} data-testid="position-a-copier">
      {ancienne ? 'Dernière position connue' : 'Vous êtes ici'}&nbsp;: <strong>{texte}</strong> ({formatAccuracy(position.accuracy)}).{' '}
      <button
        type="button"
        className="btn-link"
        data-testid="copier-position"
        onClick={() => void copier()}
      >
        Copier
      </button>
      <span role="status">
        {etat && (etat.copie ? ` Copié : ${etat.texte}.` : ` Copie refusée. À recopier : ${etat.texte}.`)}
      </span>
    </p>
  )
}
