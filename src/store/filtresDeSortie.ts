import { create } from 'zustand'
import {
  ALL_FILTERS,
  CHAMPS_DU_PILOTE,
  CHAMPS_LIBRES,
  CHAMPS_PILOTES,
  DENIVELES,
  DUREES,
  LONGUEURS,
  PROXIMITES,
  TOUTES_LONGUEURS,
  type ChampPilote,
  type DiscoveryFilters,
} from '../core/discovery.ts'
import { lireIntention, type Fragment } from '../core/intention.ts'

/** Le tri de la liste des itinéraires. */
export type SortKey = 'pct' | 'name' | 'length' | 'duration'

/**
 * Ce que « Trouver une sortie » a posé — un état qui survit à la liste.
 *
 * ## Pourquoi un store, et pas des `useState` dans la liste
 *
 * En disposition compacte, une section hors de l'onglet actif n'est pas
 * montée (`App.tsx`). Les filtres vivaient dans `ItineraryList` : aller voir
 * la carte puis revenir les remettait à zéro, sans un mot (audit du 02/12,
 * I6, #761). En disposition large, la liste reste montée et les filtres
 * tenaient déjà : le store donne à l'écran compact ce que l'écran large
 * avait.
 *
 * ## Pourquoi un store à part, et pas `appStore`
 *
 * Pour la même raison que `reseauxVisibles.ts` (#322) : c'est un réglage
 * d'écran. Il ne se persiste pas, ne se sauvegarde pas, ne survit pas au
 * rechargement, et ne touche à aucun comptage.
 */
export interface FiltresDeSortie {
  query: string
  sortKey: SortKey
  longueurIndex: number
  dureeIndex: number
  deniveleIndex: number
  proximiteIndex: number
  shape: DiscoveryFilters['shape']
  sol: DiscoveryFilters['sol']

  /**
   * Le palier de détour choisi, ou `null` pour « peu importe » (issue #156).
   *
   * C'est bien la personne qui le choisit, comme pour la longueur ou la
   * durée. Un booléen « avec de l'eau » serait une promesse, et l'issue
   * l'interdit : un POI absent d'OpenStreetMap ne veut pas dire qu'il n'y a
   * pas d'eau, il veut dire que personne ne l'a saisi.
   */
  detourEau: number | null

  /**
   * Ce qu'une question en toutes lettres a posé (pierre 0 de
   * `docs/IA_LOCALE.md`).
   *
   * **Pourquoi un état à part plutôt que des index de paliers.** Les
   * paliers de longueur sont des tranches — « 5 à 10 km », « 10 à 20 km ».
   * « Moins de 12 km » ne rentre dans aucune : la ranger dans « 10 à 20 km »
   * écarterait les randos de trois kilomètres que personne n'a exclues, et
   * la ranger dans « moins de 10 km » couperait à douze. Les deux mentent.
   *
   * Le filtre, lui, accepte des nombres libres : c'est le `<select>` qui est
   * une commodité, pas la donnée. La question écrit donc les nombres, et
   * chaque `<select>` concerné gagne une option « d'après votre question »
   * tant qu'elle le pilote — pour que le panneau montre **exactement** ce
   * qui s'applique. Choisir un palier à la main reprend la main.
   */
  depuisQuestion: Partial<DiscoveryFilters> | null
  question: string
  incompris: string[]

  /**
   * Ce que la question a fait tenir, pour le dire — pas seulement ce qu'elle
   * n'a pas tenu (issue #477). La donnée existait déjà dans `Intention`
   * (`compris[].texte`, déjà gardée par `tests/unit/intention.test.ts`) ;
   * seul l'écran la taisait, en ne montrant que l'ignoré.
   */
  compris: Fragment[]
}

export const FILTRES_DE_DEPART: FiltresDeSortie = {
  query: '',
  sortKey: 'pct',
  longueurIndex: 0,
  dureeIndex: 0,
  deniveleIndex: 0,
  proximiteIndex: 0,
  shape: 'all',
  sol: 'all',
  detourEau: null,
  depuisQuestion: null,
  question: '',
  incompris: [],
  compris: [],
}

export const useFiltresDeSortie = create<FiltresDeSortie>(() => ({
  ...FILTRES_DE_DEPART,
}))

/**
 * Le setter d'un champ, à la façon d'un `useState` : une valeur, ou une
 * fonction de la valeur d'avant. Aucun champ ne porte de fonction, la
 * distinction est donc sans ambiguïté.
 */
export function poserFiltre<K extends keyof FiltresDeSortie>(cle: K) {
  type V = FiltresDeSortie[K]
  return (valeur: V | ((avant: V) => V)): void => {
    useFiltresDeSortie.setState((etat) => {
      const suite: Partial<FiltresDeSortie> = {}
      suite[cle] =
        typeof valeur === 'function'
          ? valeur(etat[cle])
          : valeur
      return suite
    })
  }
}

const setDepuisQuestion = poserFiltre('depuisQuestion')

/**
 * Ce que les paliers et la phrase demandent, réunis.
 *
 * Lu à deux endroits : la liste, qui filtre, et « Trouver une sortie », qui
 * dit si un filtre est actif (#760). Une seule fonction, donc un seul avis.
 */
export function filtresPoses(
  etat: Pick<
    FiltresDeSortie,
    | 'longueurIndex'
    | 'dureeIndex'
    | 'deniveleIndex'
    | 'proximiteIndex'
    | 'shape'
    | 'sol'
    | 'depuisQuestion'
  >,
): DiscoveryFilters {
  const plage = LONGUEURS[etat.longueurIndex] ?? TOUTES_LONGUEURS
  return {
    ...ALL_FILTERS,
    minKm: plage.minKm,
    maxKm: plage.maxKm,
    maxMinutes: DUREES[etat.dureeIndex]?.minutes ?? null,
    maxGain: DENIVELES[etat.deniveleIndex]?.gain ?? null,
    maxAwayKm: PROXIMITES[etat.proximiteIndex]?.km ?? null,
    shape: etat.shape,
    sol: etat.sol,
    // Ce que la question a posé l'emporte sur le palier, et seulement sur
    // les champs qu'elle a posés : elle n'efface rien d'autre.
    ...etat.depuisQuestion,
  }
}

/**
 * Le palier d'eau ne vaut que sur les points chargés pour cette zone. Gardé
 * d'une zone à l'autre (#761), il vidait la liste de la suivante, où rien
 * n'est encore cherché — et son `<select>` n'y existe pas encore pour le
 * montrer (relecture adverse du 17/12).
 */
export function palierDEau(detourEau: number | null, hasPois: boolean): number | null {
  return hasPois ? detourEau : null
}

/** Un critère au moins écarte-t-il des itinéraires ? */
export function unFiltreEstActif(filtres: DiscoveryFilters, palierEau: number | null): boolean {
  return (
    palierEau !== null ||
    CHAMPS_LIBRES.some((champ) => filtres[champ] !== null) ||
    filtres.shape !== 'all' ||
    filtres.sol !== 'all'
  )
}

/** Remet tous les critères à zéro, et rien d'autre : ni le tri, ni le filtre par nom. */
export function reinitialiserLesFiltres(): void {
  const { query, sortKey } = useFiltresDeSortie.getState()
  useFiltresDeSortie.setState({ ...FILTRES_DE_DEPART, query, sortKey })
}

/** Lit la phrase, et pose dans les listes ce qu'elle a compris. */
export function lancerLaQuestion(texte: string): void {
  const lue = lireIntention(texte)
  if (lue.compris.length === 0) {
    setDepuisQuestion(null)
    poserFiltre('incompris')(lue.incompris)
    poserFiltre('compris')([])
    return
  }
  /*
    `shape` et `sol` ont des options exactes dans leurs listes : la
    question les y pose directement. Les cinq autres sont des nombres
    libres, qu'aucun palier ne représente forcément.

    Une boucle sur la table plutôt que cinq `else if` recopiés : ils
    disaient la même chose cinq fois, et le cinquième était de toute façon
    inatteignable pour le vérificateur de types. `lue.filtres` part de
    `ALL_FILTERS`, tout à `null` — seul ce qu'une règle a posé en sort.
  */
  poserFiltre('shape')(lue.filtres.shape)
  poserFiltre('sol')(lue.filtres.sol)
  const pose: Partial<DiscoveryFilters> = {}
  for (const clef of CHAMPS_LIBRES) {
    const valeur = lue.filtres[clef]
    if (valeur !== null) pose[clef] = valeur
  }
  setDepuisQuestion(Object.keys(pose).length > 0 ? pose : null)
  poserFiltre('incompris')(lue.incompris)
  poserFiltre('compris')(lue.compris)
}

/**
 * Rendre la main sur un champ que la question tenait.
 *
 * Les deux bornes de longueur partent ensemble : une question qui a posé
 * « entre 8 et 12 km » ne laisse pas un minimum orphelin quand on choisit
 * un palier à la main.
 *
 * On reconstruit l'objet à partir des clés qu'on garde, plutôt que de
 * poser `undefined` : `exactOptionalPropertyTypes` refuse la seconde
 * façon, et il a raison — « absent » et « présent et indéfini » ne sont
 * pas la même chose quand on étale l'objet sur les filtres.
 */
export function reprendreLaMain(champ: ChampPilote): void {
  setDepuisQuestion((avant) => {
    if (!avant) return avant
    const gardees = CHAMPS_PILOTES.filter((c) => c !== champ).flatMap(
      (c) => CHAMPS_DU_PILOTE[c],
    )
    const apres: Partial<DiscoveryFilters> = {}
    for (const clef of gardees) {
      const valeur = avant[clef]
      if (valeur !== undefined) apres[clef] = valeur
    }
    return Object.keys(apres).length > 0 ? apres : null
  })
}
