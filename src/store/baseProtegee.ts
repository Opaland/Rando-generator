import type { SentiersDb } from '../db/database.ts'

/**
 * Une base qui demande à être conservée dès qu'on lui confie quelque chose
 * que la personne ne saurait pas refaire : une trace, un itinéraire à elle,
 * un parcours déclaré (#1005).
 *
 * Posé sur les écritures plutôt qu'appelé par chaque geste : seul l'import
 * de traces y pensait. Restaurer une sauvegarde, enregistrer une sortie ou
 * déclarer un parcours laissait tout à la merci du navigateur.
 *
 * Les zones et les réglages n'y sont pas : ils se rechargent. Le tampon de
 * la sortie en cours non plus : certains navigateurs posent une question, et
 * ce serait au moment où ils demandent déjà la position.
 */
export function baseProtegee(db: SentiersDb, proteger: () => Promise<void>): SentiersDb {
  const puisProteger =
    <T>(ecrire: (valeur: T) => Promise<void>) =>
    async (valeur: T) => {
      await ecrire(valeur)
      void proteger()
    }
  return {
    ...db,
    saveTrack: puisProteger((t) => db.saveTrack(t)),
    saveCustomItinerary: puisProteger((i) => db.saveCustomItinerary(i)),
    declarerParcours: puisProteger((p) => db.declarerParcours(p)),
  }
}
