import { resumeObjectif, type ResumeObjectif } from '../core/objectifs.ts'
import { STEP_METERS, type Itinerary } from '../core/types.ts'
import { appariementDe } from '../core/appariementDe.ts'
import type { MatchResult } from '../core/matching.ts'

/**
 * Les objectifs épinglés (issue #13), sortis du store (revue technique du
 * 30/09 — anticiper une extraction avant que le plafond d'`appStore.ts` ne
 * casse, plutôt que la faire sous la pression d'une fonctionnalité).
 *
 * Un objectif n'est qu'un identifiant qu'on bascule et qu'on persiste ; ce
 * qu'il reste à marcher — `resumeObjectif`, dans `core/objectifs.ts` — se
 * calcule à la demande depuis les échantillons du matching, jamais stocké.
 */

export interface EtatObjectifs {
  /**
   * Itinéraires épinglés comme objectifs. Le tableau de bord constate ; un
   * objectif dit par où continuer.
   */
  objectifs: number[]
}

export interface ActionsObjectifs {
  /** Épingle (ou dépingle) un itinéraire comme objectif. */
  basculerObjectif: (id: number) => Promise<void>
  /**
   * Épingle ceux d'une sauvegarde, sans toucher aux autres (#1150). `garder`
   * à faux quand la base ne s'est pas ouverte : la liste en mémoire n'est
   * alors pas celle de l'appareil, et l'écrire effacerait la vraie.
   */
  ajouterObjectifs: (ids: number[], garder: boolean) => Promise<void>
  /** Ce qu'il reste sur un objectif : mètres, pourcentage, tronçons. */
  resumeDeLObjectif: (id: number) => ResumeObjectif | null
}

export const OBJECTIFS_AU_REPOS: EtatObjectifs = { objectifs: [] }

/**
 * Relit la liste depuis la base. Stockée en JSON parce que le magasin de
 * réglages ne connaît que des nombres et des chaînes ; un contenu abîmé ne
 * doit pas empêcher l'application de démarrer.
 */
export function lireObjectifs(brut: number | string | undefined): number[] {
  if (typeof brut !== 'string') return []
  try {
    const lu: unknown = JSON.parse(brut)
    // Un identifiant est un entier : `1e999` relu de JSON vaut l'infini, et
    // `2 ** 53` n'en désigne plus un seul (fuzz, #670).
    return Array.isArray(lu) ? lu.filter((id): id is number => Number.isSafeInteger(id)) : []
  } catch {
    return []
  }
}

interface DependancesObjectifs {
  lire: () => {
    objectifs: number[]
    matching: MatchResult | null
    customMatching: MatchResult | null
    itineraries: Itinerary[]
    customItineraries: Itinerary[]
  }
  set: (partiel: { objectifs: number[] }) => void
  /** Écrit le réglage puis l'applique — voir `reglagesPersistants.ts`. */
  enregistrerReglage: (
    clef: 'objectifs',
    valeur: string,
    appliquer: () => void,
  ) => Promise<void>
}

export function trancheObjectifs(
  deps: DependancesObjectifs,
): ActionsObjectifs {
  const poser = (objectifs: number[]) =>
    deps.enregistrerReglage('objectifs', JSON.stringify(objectifs), () => {
      deps.set({ objectifs })
    })

  return {
    async basculerObjectif(id) {
      const actuels = deps.lire().objectifs
      await poser(
        actuels.includes(id)
          ? actuels.filter((autre) => autre !== id)
          : [...actuels, id],
      )
    },

    async ajouterObjectifs(ids, garder) {
      const objectifs = [...new Set([...deps.lire().objectifs, ...ids])]
      if (garder) await poser(objectifs)
      else deps.set({ objectifs })
    },

    resumeDeLObjectif(id) {
      const { matching, customMatching, itineraries, customItineraries } = deps.lire()
      const itineraire = [...itineraries, ...customItineraries].find(
        (i) => i.osmRelationId === id,
      )
      const appariement = itineraire && appariementDe(itineraire, { matching, customMatching })
      if (!itineraire || !appariement) return null
      return resumeObjectif(itineraire, appariement.samples, STEP_METERS)
    },
  }
}
