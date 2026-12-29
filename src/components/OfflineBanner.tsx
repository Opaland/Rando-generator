import { useEffect, useReducer, useState } from 'react'
import { REQUETE_COMPACTE } from '../lib/ecran.ts'
import {
  CONNECTIVITY_MESSAGE,
  initialConnectivity,
  isOffline,
  reduceConnectivity,
} from '../core/connectivity.ts'
import { conteneurServiceWorker } from '../lib/serviceWorker.ts'
import { Avis } from './Avis.tsx'
import styles from './OfflineBanner.module.css'

/** Au-delà, on considère que le service worker ne répondra pas. */
const REPONSE_SW_MS = 3_000

interface ConnectivityMessage {
  type?: string
  cacheFallback?: boolean
}

/**
 * Demande au service worker s'il a servi l'application depuis le cache faute
 * de réseau. C'est le seul moyen de le savoir quand la coupure précède le
 * chargement de la page : `navigator.onLine` reste alors optimiste et aucun
 * événement `offline` n'est émis.
 */
function demanderAuServiceWorker(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const controleur = conteneurServiceWorker()?.controller
    if (!controleur) {
      resolve(false)
      return
    }
    const canal = new MessageChannel()
    const minuteur = setTimeout(() => {
      canal.port1.close()
      resolve(false)
    }, REPONSE_SW_MS)
    canal.port1.onmessage = (event: MessageEvent<ConnectivityMessage>) => {
      clearTimeout(minuteur)
      resolve(event.data.cacheFallback === true)
    }
    controleur.postMessage({ type: CONNECTIVITY_MESSAGE }, [canal.port2])
  })
}

/**
 * Bandeau affiché sans connexion. Il dit précisément ce qui reste possible
 * et ce qui ne l'est pas : promettre un « mode hors-ligne » complet alors
 * que charger une zone reste impossible serait trompeur, et se paierait au
 * mauvais moment — en pleine forêt.
 */
export function OfflineBanner() {
  const [etat, dispatch] = useReducer(
    reduceConnectivity,
    navigator.onLine,
    initialConnectivity,
  )

  // Une ligne, et le reste au toucher (#1098) : le bandeau en prenait sept
  // au téléphone, au moment où l'écran sert le plus. Au bureau, où la place
  // ne manque pas, le détail est ouvert d'emblée.
  const [detail, setDetail] = useState(() => !window.matchMedia(REQUETE_COMPACTE).matches)

  useEffect(() => {
    const enLigne = () => {
      dispatch('online')
    }
    const horsLigne = () => {
      dispatch('offline')
    }
    window.addEventListener('online', enLigne)
    window.addEventListener('offline', horsLigne)

    const surMessage = (event: MessageEvent<ConnectivityMessage>) => {
      if (event.data.type !== CONNECTIVITY_MESSAGE) return
      // Un réseau lent finit par répondre : le bandeau s'en va avec (#1006).
      dispatch(event.data.cacheFallback === true ? 'cache-fallback' : 'cache-lache')
    }
    const conteneur = conteneurServiceWorker()
    conteneur?.addEventListener('message', surMessage)

    let vivant = true
    void demanderAuServiceWorker().then((secours) => {
      if (secours && vivant) dispatch('cache-fallback')
    })

    return () => {
      vivant = false
      window.removeEventListener('online', enLigne)
      window.removeEventListener('offline', horsLigne)
      conteneur?.removeEventListener('message', surMessage)
    }
  }, [])

  if (!isOffline(etat)) return null

  return (
    <Avis
      ton="attention"
      signe="hors-ligne"
      mot="Hors connexion."
      className={styles.banner}
      role="status"
      testId="offline-banner"
      geste={
        <button
          type="button"
          className="btn-link"
          aria-expanded={detail}
          onClick={() => {
            setDetail(!detail)
          }}
        >
          Détail
        </button>
      }
      suite={
        detail && (
          <p className={styles.detail}>
            Vos sorties, vos itinéraires, les fonds de carte déjà consultés et les
            randonnées emportées restent disponibles, points d’intérêt compris.
            Charger une nouvelle zone demandera du réseau, comme le relief et les
            points d’intérêt d’une randonnée que vous n’avez pas emportée.
          </p>
        )
      }
    />
  )
}
