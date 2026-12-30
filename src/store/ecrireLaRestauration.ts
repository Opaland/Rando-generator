import type { SentiersDb } from '../db/database.ts'
import { resumeFusion } from '../core/backup.ts'
import type { ParcoursDeclare } from '../core/declaratif.ts'
import type { Itinerary, Track } from '../core/types.ts'

/**
 * Les écritures d'une restauration, et ce que la base en a vraiment reçu
 * (#559, point 5).
 *
 * Une écriture refusée en route — appareil plein — laissait une trace en
 * base, aucune à l'écran, et aucun message : l'exception remontait jusqu'à
 * un `void` dans `Backup.tsx`. L'écran doit montrer ce qui est écrit, ni
 * plus ni moins, et dire que la restauration s'est arrêtée. Sans base, rien
 * n'est écrit et tout est montré, comme avant.
 *
 * Sorti de `trancheSauvegarde.ts`, que ce correctif portait de 255 à 301
 * lignes pour un plafond de 270 : c'est un mécanisme entier, avec sa raison.
 */
export type BaseDeRestauration = Pick<
  SentiersDb,
  'saveTrack' | 'saveCustomItinerary' | 'declarerParcours'
>

export interface RestaurationEcrite {
  traces: Track[]
  persos: Itinerary[]
  /**
   * Les déclarations **nouvelles** que la base a reçues, une à une. C'était
   * un booléen « toutes écrites » : refusée à la troisième sur quatre, la
   * restauration en laissait deux en base et aucune à l'écran (revue du
   * 20/10).
   */
  declarations: ParcoursDeclare[]
  interrompue: boolean
}

export async function ecrireLaRestauration(
  db: BaseDeRestauration | null,
  neufs: {
    traces: Track[]
    persos: Itinerary[]
    declarations: ParcoursDeclare[]
  },
): Promise<RestaurationEcrite> {
  if (!db) {
    return { ...neufs, interrompue: false }
  }
  const ecrit: RestaurationEcrite = {
    traces: [],
    persos: [],
    declarations: [],
    interrompue: false,
  }
  try {
    for (const track of neufs.traces) {
      await db.saveTrack(track)
      ecrit.traces.push(track)
    }
    for (const itin of neufs.persos) {
      await db.saveCustomItinerary(itin)
      ecrit.persos.push(itin)
    }
    /*
      Les déclarations déjà en base ne sont pas réécrites : chacune y est
      rangée sous son itinéraire, rien ne les efface. Les réécrire, lues
      avant les `await` ci-dessus, ramenait celle qu'on décochait pendant
      l'import (revue globale du 12/12, #842).
    */
    for (const declaration of neufs.declarations) {
      await db.declarerParcours(declaration)
      ecrit.declarations.push(declaration)
    }
  } catch {
    ecrit.interrompue = true
  }
  return ecrit
}

const TETE_INTERROMPUE = 'Restauration interrompue'

/** Ce compte rendu dit-il un arrêt ? Une coche « fait » y mentirait (#1098). */
export function estInterrompue(resume: string): boolean {
  return resume.startsWith(TETE_INTERROMPUE)
}

/**
 * Le compte rendu de ce qui est **entré**, et l'arrêt s'il y en a eu un.
 */
export function resumeDeRestauration(
  ecrit: RestaurationEcrite,
  traces: Parameters<typeof resumeFusion>[0],
  persos: Parameters<typeof resumeFusion>[1],
  /** Ce qui n'était qu'en mémoire, faute de place, et que la base a reçu. */
  rattrapes = 0,
  objectifsAjoutes = 0,
): string {
  const fusion = resumeFusion(
    { ...traces, ajoutees: ecrit.traces.length },
    { ...persos, ajoutes: ecrit.persos.length },
    ecrit.declarations.length,
    objectifsAjoutes,
  )
  const resume = rattrapes > 0 ? `${fusion} ${phraseDuRattrapage(rattrapes)}` : fusion
  return ecrit.interrompue
    ? `${TETE_INTERROMPUE} : le navigateur a refusé d’enregistrer la suite. ${resume}`
    : resume
}

function phraseDuRattrapage(n: number): string {
  return n === 1
    ? 'Un élément qui n’était pas encore enregistré dans ce navigateur l’est maintenant.'
    : `${String(n)} éléments qui n’étaient pas encore enregistrés dans ce navigateur le sont maintenant.`
}
