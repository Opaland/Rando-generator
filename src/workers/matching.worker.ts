/// <reference lib="webworker" />
import { runMatching, type MatchResult } from '../core/matching.ts'
import {
  decompacter,
  relireLesPoints,
  type ItinerairesCompacts,
} from '../core/geometrieCompacte.ts'

export interface MatchRequest {
  requestId: number
  /** Compacts : recopier chaque point figeait l'écran (#1126). */
  itineraires: ItinerairesCompacts
  trackPoints: Float64Array
  /** Même longueur et même ordre que `trackPoints` (issue #150). */
  trackTimes?: (number | null)[] | undefined
  /** Voir `MatchOptions.coupures` (#560). */
  coupures?: number[] | undefined
  toleranceMeters: number
  stepMeters: number
  computedAt: string
}

export interface MatchResponse {
  requestId: number
  result: MatchResult
}

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = (event: MessageEvent<MatchRequest>) => {
  const {
    requestId,
    itineraires,
    trackPoints,
    trackTimes,
    coupures,
    toleranceMeters,
    stepMeters,
    computedAt,
  } = event.data
  const result = runMatching(decompacter(itineraires), relireLesPoints(trackPoints), {
    toleranceMeters,
    stepMeters,
    computedAt,
    trackTimes,
    coupures,
  })
  scope.postMessage({ requestId, result } satisfies MatchResponse)
}
