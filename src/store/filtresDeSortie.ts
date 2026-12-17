import { create } from 'zustand'
import type { DiscoveryFilters } from '../core/discovery.ts'
import type { Fragment } from '../core/intention.ts'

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
