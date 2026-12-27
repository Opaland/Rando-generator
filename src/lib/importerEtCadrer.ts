import { empriseDesNouvelles } from '../core/emprise.ts'
import { useAppStore } from '../store/appStore.ts'

/**
 * Importe des fichiers, montre sur la carte ce qui vient d'arriver, et rend
 * le nombre de traces ajoutées.
 *
 * La carte restait sur la zone, et la trace y faisait quelques pixels (#743).
 * On compte les traces et non les fichiers : une archive en contient
 * plusieurs, un fichier peut être importé tout en signalant quelque chose.
 */
export async function importerEtCadrer(fichiers: File[]): Promise<number> {
  const avant = useAppStore.getState().tracks
  await useAppStore.getState().importGpxFiles(fichiers)
  const apres = useAppStore.getState().tracks
  const cadre = empriseDesNouvelles(avant, apres)
  if (cadre) useAppStore.getState().focusOnBounds(cadre)
  return apres.length - avant.length
}
