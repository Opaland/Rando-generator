import { useEffect, useMemo, useState } from 'react'
import type { ParcoursDeclare } from '../core/declaratif.ts'
import type { MatchResult } from '../core/matching.ts'
import {
  bornesDe,
  bornesInversees,
  garderLaPeriode,
  libelleDesBornes,
  phraseSansDate,
  type Periode,
} from '../core/periode.ts'
import { assemblerPourLAppariement } from '../core/segmentsDeTrace.ts'
import { STEP_METERS, type Itinerary, type Track } from '../core/types.ts'
import { useAppStore } from './appStore.ts'
import { computeMatching } from './matchingClient.ts'

/** Ce que le tableau de bord montre : depuis toujours, ou sur une période (#803). */
interface Bilan {
  matching: MatchResult | null
  tracks: Track[]
  declares: ParcoursDeclare[]
  /**
   * La période **de ces chiffres**, en mots ; `null` : depuis toujours. Tant
   * qu'un calcul court ou que deux dates sont dans le désordre, c'est la
   * précédente : la vider ferait sauter la page sous le doigt qui choisit.
   */
  libelle: string | null
  /** Ce qu'il y a à dire de la période choisie, chiffres prêts ou non. */
  note: { sansDate: string | null; inversee: boolean } | null
  enCalcul: boolean
}

/** Un calcul de période, et l'entrée exacte dont il vient : une autre le périme. */
interface Calcul {
  borne: { tracks: Track[]; declares: ParcoursDeclare[]; libelle: string }
  itineraries: Itinerary[]
  toleranceMeters: number
  result: MatchResult
}

/**
 * Le bilan d'une période se calcule **à côté** de la progression, jamais à sa
 * place : la carte, la liste, les objectifs, les suggestions et ce qui part
 * vers Claude lisent `matching` et comptent toutes les sorties. Remplacer
 * `matching` leur aurait fait proposer un sentier déjà fait, « jamais marché »
 * selon l'année choisie.
 *
 * Mêmes points, mêmes coupures, même tolérance que la progression (§4ter) :
 * seules les sorties changent.
 */
export function useBilanDePeriode(periode: Periode): Bilan {
  const tracks = useAppStore((s) => s.tracks)
  const declares = useAppStore((s) => s.parcoursDeclares)
  const itineraries = useAppStore((s) => s.itineraries)
  const toleranceMeters = useAppStore((s) => s.toleranceMeters)
  const matching = useAppStore((s) => s.matching)
  const matchingBusy = useAppStore((s) => s.matchingBusy)
  const [calcul, setCalcul] = useState<Calcul | null>(null)

  const borne = useMemo(() => {
    const bornes = bornesDe(periode, new Date())
    if (bornes === null) return null
    const sorties = garderLaPeriode(tracks, bornes)
    const coches = garderLaPeriode(declares, bornes)
    return {
      tracks: sorties.gardes,
      declares: coches.gardes,
      libelle: libelleDesBornes(bornes),
      note: {
        sansDate: phraseSansDate(sorties.sansDate, coches.sansDate),
        inversee: bornesInversees(bornes),
      },
    }
  }, [periode, tracks, declares])

  // Deux dates dans le désordre ne se comptent pas : elles se corrigent.
  const retenues = borne?.note.inversee ? null : borne
  useEffect(() => {
    if (!retenues || itineraries.length === 0) return
    let abandonne = false
    void computeMatching({
      itineraries,
      ...assemblerPourLAppariement(retenues.tracks),
      toleranceMeters,
      stepMeters: STEP_METERS,
      computedAt: new Date().toISOString(),
    }).then((result) => {
      if (!abandonne) setCalcul({ borne: retenues, itineraries, toleranceMeters, result })
    })
    return () => {
      abandonne = true
    }
  }, [retenues, itineraries, toleranceMeters])

  const toujours = { matching, tracks, declares, libelle: null }
  if (borne === null) return { ...toujours, note: null, enCalcul: matchingBusy }
  const { note } = borne
  const aJour =
    calcul?.borne === borne &&
    calcul.itineraries === itineraries &&
    calcul.toleranceMeters === toleranceMeters
  // Une autre zone n'a rien à montrer ici : ses chiffres seraient faux.
  const chiffres =
    calcul?.itineraries === itineraries
      ? { ...calcul.borne, matching: calcul.result }
      : toujours
  return { ...chiffres, note, enCalcul: !aJour && !note.inversee }
}
