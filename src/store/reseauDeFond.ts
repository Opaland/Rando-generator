import { create } from 'zustand'
import type { FeatureCollection, LineString } from 'geojson'
import { jeuPdiprPour, parseReseauPdipr, reseauVide } from '../core/pdipr.ts'
import { attributionHtml } from '../lib/attribution.ts'
import { memoriserJson } from './sourcesLocales.ts'

/**
 * Le réseau de fond PDIPR de la zone **demandée** (#87) : affichée, ou
 * choisie et en cours de chargement (#700, voir `abandonnerLeReseauDe`).
 *
 * ## Pourquoi un store à part
 *
 * Deux lecteurs : la carte, qui le peint, et la légende, qui ne nomme que ce
 * qui est dessiné (`core/legende.ts`). Si la légende se contentait de
 * savoir que la zone **pourrait** avoir un PDIPR, elle le nommerait hors
 * ligne, quand le fichier n'a pas pu venir — une légende qui ment, le défaut
 * exact du constat U6. Les deux lisent donc le même état : le réseau
 * effectivement reçu. Le crédit du Département le suit pour la même raison
 * (#668) : la carte ne crédite que ce qu'elle peint.
 *
 * Hors d'`appStore.ts` pour la même raison que `reseauxVisibles.ts` : rien
 * ici ne se persiste ni ne se sauvegarde, et l'issue #155 refuse que le
 * store des données regrossisse.
 */
interface EtatReseauDeFond {
  reseau: FeatureCollection<LineString>
  /** L'attribution HTML du Département dont le réseau est peint, ou rien. */
  attribution: string | null
}

export const useReseauDeFond = create<EtatReseauDeFond>(() => ({
  reseau: reseauVide(),
  attribution: null,
}))

/** Un accès mémorisé par fichier, créé à la première demande. */
const chargeurs = new Map<string, () => Promise<FeatureCollection<LineString>>>()

function telecharger(zoneKey: string | null): Promise<FeatureCollection<LineString>> {
  const jeu = jeuPdiprPour(zoneKey)
  if (jeu === null) return Promise.resolve(reseauVide())
  let charger = chargeurs.get(jeu.fichier)
  if (!charger) {
    charger = memoriserJson(
      `${import.meta.env.BASE_URL}${jeu.fichier}`,
      (data) => parseReseauPdipr(data, jeu.emprise),
      (reseau) => reseau.features.length === 0,
    )
    chargeurs.set(jeu.fichier, charger)
  }
  return charger()
}

/** La dernière zone demandée : une réponse lente pour une zone quittée ne s'applique pas. */
let zoneDemandee: string | null = null
/** Le numéro de la dernière demande, même zone comprise (#717). */
let derniereDemande = 0

/**
 * Charge le réseau de fond de cette zone — vide quand aucun département ne
 * le publie pour elle, et jamais téléchargé alors, puisqu'il pèse plus que
 * l'application. `apres` le fait passer derrière un téléchargement attendu.
 */
export async function chargerReseauDeFond(
  zoneKey: string | null,
  apres?: Promise<void>,
): Promise<void> {
  derniereDemande += 1 // avant tout `await` : `demanderReseauDeFond` le lit aussitôt
  // Changer de zone efface tout de suite l'ancien réseau : l'Isère ne doit
  // pas rester peinte sous la Loire le temps d'un téléchargement.
  if (zoneDemandee !== zoneKey) {
    useReseauDeFond.setState({ reseau: reseauVide(), attribution: null })
  }
  zoneDemandee = zoneKey
  if (apres) await apres
  if (zoneDemandee !== zoneKey) return
  const reseau = await telecharger(zoneKey)
  if (zoneDemandee !== zoneKey) return
  const jeu = jeuPdiprPour(zoneKey)
  const attribution =
    jeu !== null && reseau.features.length > 0 ? attributionHtml(jeu.credit) : null
  useReseauDeFond.setState({ reseau, attribution })
}

/**
 * Rend la main à la zone affichée quand la zone choisie ne s'affiche pas.
 *
 * Depuis #700 (décision de Cédric, 02/12), `loadZone` demande le réseau au
 * **choix** de la zone, sans attendre Overpass : le fichier est embarqué, il
 * arrive en moins d'une seconde, quand Overpass mettait jusqu'à 127 s
 * (mesuré le 23/11). Si la zone choisie ne s'affiche jamais (Overpass en
 * échec sans copie, chargement dépassé par un autre), légende et crédit
 * nommaient un Département absent de l'écran : on revient à la zone
 * affichée, comme quand on annule (Cédric, 02/12).
 *
 * Seulement si **cette demande** est encore la dernière (#717) : un choix plus
 * récent — l'Ain après l'Isère, ou l'Isère re-choisie après une annulation —
 * ne doit pas être défait par la réponse périmée d'avant. Un autre chargement
 * qui ne demande pas de réseau (`loadRef`, `loadAutour`) ne compte pas : s'il
 * échoue, le retour à la zone affichée a toujours lieu.
 */
export async function abandonnerLeReseauDe(
  demande: number,
  zoneAffichee: string | null,
): Promise<void> {
  if (demande !== derniereDemande) return
  await chargerReseauDeFond(zoneAffichee)
}

/**
 * Demande le réseau de cette zone et rend le numéro de la demande. Le fichier
 * ne part qu'`apres` l'extrait (#1111) : ensemble, ils se partageaient le débit
 * d'un réseau lent, et ce fond retardait les itinéraires eux-mêmes.
 */
export function demanderReseauDeFond(zoneKey: string, apres: Promise<void>): number {
  void chargerReseauDeFond(zoneKey, apres)
  return derniereDemande
}
