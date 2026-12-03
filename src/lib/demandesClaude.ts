import { decider, echeance, elaguer, messageDePlafond } from '../core/plafondClaude.ts'

/**
 * Le journal des demandes à Claude, et la garde qui le lit (issue #724).
 *
 * Gardé sur l'appareil sous un nom à part — `sentiers.claude.demandes`,
 * hors du préfixe `sentiers.reglage.` comme la clé (`store/cleClaude.ts`) :
 * ni la sauvegarde ni l'oubli des réglages ne le touchent. Il ne contient
 * que des instants, ceux des 24 dernières heures. Sans stockage (navigation
 * privée stricte), il vit en mémoire, pour l'onglet.
 */
export const CLEF_DEMANDES = 'sentiers.claude.demandes'

let enMemoire: number[] = []

function stockage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

function lire(): number[] {
  try {
    const brut = stockage()?.getItem(CLEF_DEMANDES)
    if (brut == null) return enMemoire
    const v: unknown = JSON.parse(brut)
    return Array.isArray(v) ? v.filter((t): t is number => typeof t === 'number') : []
  } catch {
    return enMemoire
  }
}

function ecrire(demandes: number[]): void {
  enMemoire = demandes
  try {
    stockage()?.setItem(CLEF_DEMANDES, JSON.stringify(demandes))
  } catch {
    // Stockage plein ou refusé : la mémoire de l'onglet tient le compte.
  }
}

/**
 * Réserve une demande, **avant** tout envoi, ou lève le message qui dit
 * pourquoi et jusqu'à quand. La demande compte même si l'envoi échoue
 * ensuite : un plafond se tient plus tôt, jamais plus tard.
 */
export function reserverUneDemande(maintenant: number = Date.now()): void {
  const passees = elaguer(lire(), maintenant)
  const d = decider(passees, maintenant)
  if (!d.autorise) throw new PlafondAtteint(messageDePlafond(d, (t) => echeance(t, maintenant)))
  ecrire([...passees, maintenant])
}

export class PlafondAtteint extends Error {}
