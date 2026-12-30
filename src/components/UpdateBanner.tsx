import { useEffect, useState } from 'react'
import { VERSION } from '../core/version.ts'
import { versionPubliee, type VersionPubliee } from '../core/versionPubliee.ts'
import { ecouterLesNouvellesVersions, surveillerLesMisesAJour } from '../lib/miseAJour.ts'
import { conteneurServiceWorker } from '../lib/serviceWorker.ts'
import { Avis } from './Avis.tsx'
import styles from './UpdateBanner.module.css'

/**
 * Bandeau « nouvelle version disponible ».
 *
 * `public/sw.js` appelle déjà `skipWaiting()` à l'installation et
 * `clients.claim()` à l'activation : un service worker neuf prend le
 * contrôle de la page sans attendre que tous les onglets se ferment. Mais
 * le code déjà chargé en mémoire ne change pas pour autant — seul un
 * rechargement l'obtient. Sans ce bandeau, une PWA ouverte depuis son icône
 * (une reprise d'onglet, jamais une nouvelle navigation) pouvait tourner des
 * semaines sur une version périmée sans que rien ne le dise — signalé en
 * usage réel le 29/09, en pleine randonnée.
 *
 * La page demande elle-même s'il y a du neuf (`lib/miseAJour.ts`), et le
 * bandeau dit ce que la version apporte quand son numéro a changé
 * (`version.json`, écrit à la construction).
 *
 * Recharger est **laissé au geste**, jamais automatique : la même page peut
 * avoir un enregistrement en cours, et le couper sans demander serait le
 * genre de surprise que ce produit évite partout ailleurs. Rien n'est perdu
 * pour autant si on recharge quand même — une sortie non terminée se
 * retrouve en pause au redémarrage, exactement comme après un onglet tué.
 */
export function UpdateBanner() {
  const [disponible, setDisponible] = useState(false)
  const [neuf, setNeuf] = useState<VersionPubliee | null>(null)

  useEffect(() => {
    const conteneur = conteneurServiceWorker()
    const arreter = conteneur ? surveillerLesMisesAJour(conteneur, window, document) : undefined
    const oublier = ecouterLesNouvellesVersions(conteneur, window, () => {
      setDisponible(true)
      // Sans réponse, le bandeau reste : seul le détail manque.
      void fetch('./version.json', { cache: 'no-store' })
        .then((reponse) => (reponse.ok ? (reponse.json() as Promise<unknown>) : null))
        .then((brut) => {
          const publiee = versionPubliee(brut)
          if (publiee && publiee.version !== VERSION) setNeuf(publiee)
        })
        .catch(() => undefined)
    })
    return () => {
      arreter?.()
      oublier()
    }
  }, [])

  if (!disponible) return null

  return (
    <Avis
      ton="attention"
      signe="info"
      mot={`Nouvelle version${neuf ? ` ${neuf.version}` : ''} disponible.`}
      className={styles.bandeau}
      role="status"
      testId="update-banner"
    >
      {' '}
      Vos données restent intactes, y compris un enregistrement en cours.
      {neuf && (
        <ul className={styles.nouveautes} data-testid="update-nouveautes">
          {neuf.nouveautes.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className={styles.recharger}
        data-testid="update-reload"
        onClick={() => {
          window.location.reload()
        }}
      >
        Recharger
      </button>
    </Avis>
  )
}
