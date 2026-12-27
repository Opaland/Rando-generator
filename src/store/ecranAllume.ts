/**
 * Garder l'écran allumé pendant une sortie enregistrée (#913).
 *
 * Écran verrouillé, certains téléphones suspendent la localisation sans
 * erreur (mesuré sur un Pixel 7, #560). L'application demandait donc de
 * garder l'écran allumé, sans rien faire pour : l'extinction automatique
 * arrivait au bout de trente secondes de poche.
 *
 * Le navigateur prête un verrou (Screen Wake Lock, W3C). Trois limites :
 *
 * - il n'existe pas partout, et il se refuse (batterie faible, page
 *   cachée) : l'écran de la sortie dit lequel des deux cas on vit ;
 * - le navigateur le **reprend** dès que la page est cachée. On le
 *   redemande au retour, sinon il ne servirait que jusqu'au premier
 *   coup d'œil à une autre application ;
 * - il n'empêche pas d'appuyer sur le bouton de verrouillage : le conseil
 *   reste donc affiché avant le départ.
 *
 * Tenu en marche seulement : en pause, l'écran s'éteint comme d'habitude.
 */

interface Verrou {
  release: () => Promise<void>
  addEventListener: (type: 'release', suite: () => void) => void
}

/**
 * L'écran est-il tenu ? `null` : on ne sait pas encore, rien à dire.
 *
 * `true` veut dire « accordé », pas « allumé » : en application installée
 * sur iOS avant 18.4, le navigateur accorde le verrou et l'écran s'éteint
 * quand même (bug WebKit 254545). L'écran de la sortie parle donc de demande.
 */
export type EcranTenu = boolean | null

export interface PortsDeLEcran {
  /** Absent quand le navigateur ne connaît pas le verrou. */
  demander: (() => Promise<Verrou>) | null
  pageVisible: () => boolean
  surVisibilite: (suite: () => void) => void
  maintenant: () => number
  dire: (tenu: EcranTenu) => void
}

/**
 * Entre deux demandes quand le verrou manque en pleine marche. Tranché au
 * jugement (§2) : assez court pour ne pas perdre une sortie, assez long
 * pour ne pas redemander à chaque position. Rien de mesuré n'en dépend.
 */
export const DELAI_ENTRE_DEMANDES_MS = 30_000

/** Rend la fonction à appeler à chaque changement de la sortie. */
export function gardienDeLEcran(ports: PortsDeLEcran): (enMarche: boolean) => void {
  let voulu = false
  // Relu après l'attente : la sortie a pu s'arrêter entre-temps.
  const toujoursVoulu = () => voulu
  let verrou: Verrou | null = null
  let enDemande = false
  let derniereDemande = -Infinity

  const lacher = () => {
    const ancien = verrou
    verrou = null
    // Un verrou déjà repris par le navigateur : rien à rendre.
    ancien?.release().catch(() => undefined)
  }

  const prendre = async () => {
    if (!voulu || verrou || enDemande || !ports.pageVisible()) return
    if (!ports.demander) {
      ports.dire(false)
      return
    }
    enDemande = true
    derniereDemande = ports.maintenant()
    try {
      const obtenu = await ports.demander()
      verrou = obtenu
      obtenu.addEventListener('release', () => {
        if (verrou !== obtenu) return
        verrou = null
        ports.dire(false)
      })
      if (toujoursVoulu()) ports.dire(true)
      else lacher()
    } catch {
      // Refusé : l'écran le dit, l'enregistrement continue, on redemandera.
      if (toujoursVoulu()) ports.dire(false)
    } finally {
      enDemande = false
    }
  }

  ports.surVisibilite(() => {
    void prendre()
  })

  return (enMarche) => {
    if (enMarche !== voulu) {
      voulu = enMarche
      ports.dire(null)
      if (enMarche) void prendre()
      else lacher()
    } else if (
      enMarche &&
      ports.maintenant() - derniereDemande >= DELAI_ENTRE_DEMANDES_MS
    ) {
      void prendre()
    }
  }
}
