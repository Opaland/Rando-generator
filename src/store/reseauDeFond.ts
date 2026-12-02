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

/**
 * Charge le réseau de fond de cette zone — vide quand aucun département ne
 * le publie pour elle, et jamais téléchargé alors, puisqu'il pèse plus que
 * l'application.
 */
export async function chargerReseauDeFond(zoneKey: string | null): Promise<void> {
  // Changer de zone efface tout de suite l'ancien réseau : l'Isère ne doit
  // pas rester peinte sous la Loire le temps d'un téléchargement.
  if (zoneDemandee !== zoneKey) {
    useReseauDeFond.setState({ reseau: reseauVide(), attribution: null })
  }
  zoneDemandee = zoneKey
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
 * (mesuré le 23/11). Mais si la zone choisie ne s'affiche jamais — Overpass
 * en échec sans copie en cache, ou chargement dépassé par un autre —, son
 * réseau restait peint, et la légende comme le crédit nommaient un
 * Département dont la zone n'était pas à l'écran (relecture adverse :
 * la Loire affichée, l'Isère créditée). Cédric a tranché (02/12) : on
 * revient à la zone affichée, comme quand on annule.
 *
 * Seulement si la zone abandonnée est encore la dernière demandée : sinon,
 * revenir défairait un choix plus récent (l'Ain choisi pendant que l'Isère
 * attendait encore Overpass).
 */
export async function abandonnerLeReseauDe(
  zoneChoisie: string,
  zoneAffichee: string | null,
): Promise<void> {
  // La zone choisie et affichée à la fois n'a pas besoin d'exception :
  // `chargerReseauDeFond` ne l'efface pas, puisqu'elle est déjà demandée.
  if (zoneDemandee !== zoneChoisie) return
  await chargerReseauDeFond(zoneAffichee)
}
