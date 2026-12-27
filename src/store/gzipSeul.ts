import { GpxError } from '../core/gpx.ts'
import { ZipError, looksLikeGzip, ouvrirUnGzip } from '../core/zip.ts'

/**
 * Rend le fichier décompressé quand on dépose un `.gz` seul, et le fichier
 * lui-même sinon (#976).
 *
 * Les traces d'un export Strava sont souvent des `.gpx.gz`. On conseillait
 * d'extraire une archive trop grosse, puis on refusait ce qui en sortait en
 * conseillant de déposer l'archive.
 *
 * `buffer` est le contenu déjà lu par l'appelant : une seconde lecture
 * doublait la mémoire, et son échec sortait avec le texte du navigateur.
 *
 * Reconnu au contenu, comme les autres formats. L'échec est une `GpxError` :
 * c'est l'erreur dont les imports montrent la phrase (`messageDeLecture`).
 */
export async function sansGzip(fichier: File, buffer: ArrayBuffer): Promise<File> {
  if (!looksLikeGzip(buffer)) return fichier
  try {
    const contenu = await ouvrirUnGzip(buffer, fichier.name)
    return new File([contenu as BlobPart], fichier.name.replace(/\.gz$/i, ''))
  } catch (error) {
    if (error instanceof ZipError) throw new GpxError(error.message)
    throw error
  }
}
