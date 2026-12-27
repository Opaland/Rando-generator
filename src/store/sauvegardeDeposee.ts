import { estUneSauvegarde } from '../core/backup.ts'
import type { DependancesImport, EtatImport } from './trancheImport.ts'

/**
 * Une sauvegarde déposée là où l'on ajoute ses sorties (#1004).
 *
 * Sur un téléphone neuf, on arrive avec `sauvegarde-sentiers-….json.gz` et
 * l'écran propose d'ajouter des fichiers. Elle y était refusée, avec un
 * conseil qui menait à un second refus, et le bon bouton est dans une section
 * que l'affichage simple ne montre pas.
 *
 * Elle est restaurée sur place plutôt que renvoyée ailleurs : restaurer
 * ajoute sans remplacer et reconnaît ce qui est déjà là, il n'y a donc rien
 * à faire confirmer.
 */

/**
 * Ce qui reste à lire d'un dépôt, une fois les sauvegardes restaurées.
 *
 * « Maintenant, importez les vôtres » : la démonstration s'efface au premier
 * vrai fichier, quel qu'il soit.
 */
export async function tracesDuDepot(
  fichiers: Iterable<File>,
  deps: Pick<DependancesImport, 'set' | 'restaurer' | 'sortirDeLaDemonstration'>,
): Promise<File[]> {
  await deps.sortirDeLaDemonstration()
  const autres: File[] = []
  for (const fichier of fichiers) {
    if (!(await estUneSauvegarde(fichier))) {
      autres.push(fichier)
      continue
    }
    const dit = await deps.restaurer(fichier)
    if (dit === null) continue
    const avis = `${fichier.name} est une sauvegarde de Sentiers, restaurée ici. ${dit}`
    deps.set((e: EtatImport) => ({
      importAvis: [...new Set([...e.importAvis, avis])],
    }))
  }
  return autres
}

/** Ce que `restaurerEtDire` lit et appelle dans le store. */
interface StoreDeSauvegarde {
  importerSauvegarde: (file: File) => Promise<void>
  clearBackupMessage: () => void
  backupMessage: string | null
}

/**
 * Restaure, et rend le compte rendu au lieu de le laisser dans « Réglages »,
 * où personne ne le lirait. `null` si la restauration a échoué : l'erreur est
 * alors déjà dans la liste de l'import.
 */
export async function restaurerEtDire(
  fichier: File,
  lire: () => StoreDeSauvegarde,
): Promise<string | null> {
  lire().clearBackupMessage()
  await lire().importerSauvegarde(fichier)
  const dit = lire().backupMessage
  lire().clearBackupMessage()
  return dit
}
