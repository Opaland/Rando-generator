/**
 * Savoir qu'une version nouvelle est publiée.
 *
 * Le navigateur ne revérifie le service worker qu'à une navigation. Une
 * application installée n'est pas rechargée mais **reprise** : sans ce qui
 * suit, elle pouvait rester des jours sur une version périmée. La page
 * demande donc elle-même au retour à l'écran, au retour du réseau, et toutes
 * les heures.
 */

/**
 * Pas deux demandes en moins de dix minutes, et une toutes les heures.
 * Deux cadences tranchées au jugement (CLAUDE.md §2) : elles ne changent
 * rien de ce qui est calculé, seulement la promptitude d'un bandeau.
 */
export const DELAI_MINIMAL_MS = 10 * 60_000
const PERIODE_MS = 60 * 60_000

type Ecoutable = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

/** Ce qu'on attend de `navigator.serviceWorker`, et rien de plus. */
type Conteneur = Ecoutable & {
  controller: unknown
  getRegistration: () => Promise<{ update: () => Promise<unknown> } | undefined>
}

type Visible = EventTarget & { visibilityState: string }

/** Rend de quoi arrêter la surveillance. */
export function surveillerLesMisesAJour(
  conteneur: Pick<Conteneur, 'getRegistration'>,
  fenetre: EventTarget,
  document: Visible,
): () => void {
  let derniere = Date.now()
  const demander = () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - derniere < DELAI_MINIMAL_MS) return
    derniere = Date.now()
    // Hors ligne, la demande échoue : ce n'est pas une erreur à montrer, ni une
    // demande qui compte. Sinon le retour du réseau, dans la minute, se taisait.
    conteneur
      .getRegistration()
      .then((enregistrement) => enregistrement?.update())
      .catch(() => {
        derniere = -Infinity
      })
  }
  document.addEventListener('visibilitychange', demander)
  fenetre.addEventListener('online', demander)
  const periode = setInterval(demander, PERIODE_MS)
  return () => {
    document.removeEventListener('visibilitychange', demander)
    fenetre.removeEventListener('online', demander)
    clearInterval(periode)
  }
}

/**
 * Le site répond-il ? Un `HEAD`, que `public/sw.js` laisse passer : un `GET`
 * rendrait hors ligne la copie gardée, comme si le réseau était là.
 */
export async function leSiteRepond(chercher: typeof fetch = fetch): Promise<boolean> {
  try {
    return (await chercher('./version.json', { method: 'HEAD', cache: 'no-store' })).ok
  } catch {
    return false
  }
}

/**
 * Appelle `signaler` quand la page chargée n'est plus la version servie :
 * un service worker neuf a pris la main, ou un fichier de l'ancienne version
 * est devenu introuvable (`vite:preloadError`) — alors que le site répond :
 * hors ligne, le SDK de Claude, absent du précache, échoue de la même façon.
 *
 * La toute première prise de contrôle d'une page qui n'en avait pas n'est
 * pas une mise à jour. Les suivantes, si — y compris pendant cette même
 * première visite, ce que l'ancienne garde (« un contrôleur au montage »)
 * laissait passer en silence.
 */
export function ecouterLesNouvellesVersions(
  conteneur: Pick<Conteneur, 'controller' | 'addEventListener' | 'removeEventListener'> | undefined,
  fenetre: EventTarget,
  signaler: () => void,
  siteRepond: () => Promise<boolean> = leSiteRepond,
): () => void {
  let arrete = false
  const surFichierIntrouvable = () => {
    void siteRepond().then((repond) => {
      if (repond && !arrete) signaler()
    })
  }
  let tenue = conteneur !== undefined && conteneur.controller !== null
  const surChangement = () => {
    if (tenue) signaler()
    tenue = true
  }
  conteneur?.addEventListener('controllerchange', surChangement)
  fenetre.addEventListener('vite:preloadError', surFichierIntrouvable)
  return () => {
    conteneur?.removeEventListener('controllerchange', surChangement)
    fenetre.removeEventListener('vite:preloadError', surFichierIntrouvable)
    arrete = true
  }
}
