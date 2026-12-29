import type { ParcoursDeclare } from '../core/declaratif.ts'
import type { Itinerary, Track } from '../core/types.ts'
import type { SentiersDb } from '../db/database.ts'

/**
 * L'accord entre la base et ce qui est en mémoire : lire l'une au démarrage,
 * y écrire ce que l'autre a de plus.
 */

const LECTURE_INCOMPLETE =
  'Une partie de vos données n’a pas pu être lue. Elles sont toujours dans ce ' +
  'navigateur : fermez les autres onglets de Sentiers et rechargez la page ' +
  'avant d’ajouter quoi que ce soit.'

/**
 * Tout ce que le démarrage relit.
 *
 * Chaque lecture échoue pour son compte. Une seule refusée rejetait
 * l'ensemble, et `init` avec : des années de sorties en base, et l'écran d'un
 * premier lancement, sans un mot (29/12). Ce qui se lit se montre, et
 * l'avertissement dit qu'il en manque.
 */
export async function lireLaBase(db: SentiersDb) {
  let incomplete = false
  const sinon = async <T, D>(lecture: Promise<T>, defaut: D): Promise<T | D> => {
    try {
      return await lecture
    } catch {
      incomplete = true
      return defaut
    }
  }
  const reglage = (cle: Parameters<SentiersDb['getSetting']>[0]) => sinon(db.getSetting(cle), undefined)
  const [
    tracks,
    customItineraries,
    tolerance,
    completion,
    lastZoneKey,
    objectifs,
    declares,
    mode,
    grosTexte,
    guideFerme,
    panneauReplie,
    annonceCalcul,
    poisEmportes,
  ] = await Promise.all([
    sinon(db.listTracks(), [] as Track[]),
    sinon(db.listCustomItineraries(), [] as Itinerary[]),
    reglage('toleranceMeters'),
    reglage('completionPct'),
    reglage('lastZoneKey'),
    reglage('objectifs'),
    sinon(db.listerParcoursDeclares(), [] as ParcoursDeclare[]),
    reglage('modeAffichage'),
    reglage('grosTexte'),
    reglage('guideFerme'),
    reglage('panneauReplie'),
    reglage('annonceCalculLue'),
    sinon(db.listerPoisEmportes(), [] as number[]),
  ])
  return {
    tracks,
    customItineraries,
    tolerance,
    completion,
    lastZoneKey,
    objectifs,
    declares,
    mode,
    grosTexte,
    guideFerme,
    panneauReplie,
    annonceCalcul,
    poisEmportes,
    avertissement: incomplete ? LECTURE_INCOMPLETE : null,
  }
}

interface EnMemoire {
  /** Les sorties fictives n'ont rien à faire en base (#172). */
  demonstration: boolean
  tracks: Track[]
  customItineraries: Itinerary[]
  parcoursDeclares: ParcoursDeclare[]
}

/**
 * Écrit ce que la mémoire porte et que la base n'a pas, et dit combien.
 *
 * Deux moments en ont besoin. Au démarrage, ce qui a été importé pendant que
 * la base s'ouvrait. Et à la restauration d'une sauvegarde : une sortie que
 * l'appareil plein avait refusée y passait pour « déjà présente », et
 * disparaissait au rechargement, alors que c'est ce geste-là qu'on conseille
 * (29/12).
 *
 * L'état est relu avant chaque écriture : ce qui a été retiré pendant ce
 * temps ne doit pas revenir (#842).
 */
export async function ecrireCeQuiManque(
  db: SentiersDb,
  lire: () => EnMemoire,
  enBase: Pick<EnMemoire, 'tracks' | 'customItineraries' | 'parcoursDeclares'>,
  traceEcrite: (id: string) => void,
): Promise<number> {
  let ecrits = 0
  const completer = async <T>(
    liste: () => T[],
    dejaLa: T[],
    cle: (element: T) => string | number,
    ecrire: (element: T) => Promise<unknown>,
  ) => {
    const connus = new Set(dejaLa.map(cle))
    for (const { element, id } of liste().map((e) => ({ element: e, id: cle(e) }))) {
      if (connus.has(id) || !liste().includes(element)) continue
      try {
        await ecrire(element)
        ecrits += 1
      } catch {
        // Quota dépassé : en mémoire pour cette session seulement.
      }
    }
  }
  await completer(
    () => (lire().demonstration ? [] : lire().tracks),
    enBase.tracks,
    (t) => t.id,
    async (trace) => {
      await db.saveTrack(trace)
      traceEcrite(trace.id)
    },
  )
  await completer(
    () => lire().customItineraries,
    enBase.customItineraries,
    (i) => i.osmRelationId,
    (itineraire) => db.saveCustomItinerary(itineraire),
  )
  await completer(
    () => lire().parcoursDeclares,
    enBase.parcoursDeclares,
    (d) => d.itineraryId,
    (declaration) => db.declarerParcours(declaration),
  )
  return ecrits
}

/** Le même, quand la base n'a pas encore été lue. */
export async function rattraperLaBase(
  db: SentiersDb | null,
  lire: () => EnMemoire,
  traceEcrite: (id: string) => void,
): Promise<number> {
  if (!db) return 0
  try {
    const [tracks, customItineraries, parcoursDeclares] = await Promise.all([
      db.listTracks(),
      db.listCustomItineraries(),
      db.listerParcoursDeclares(),
    ])
    const enBase = { tracks, customItineraries, parcoursDeclares }
    return await ecrireCeQuiManque(db, lire, enBase, traceEcrite)
  } catch {
    // Une base qui ne se lit pas : la restauration dira elle-même ce qu'elle
    // n'a pas pu écrire.
    return 0
  }
}
