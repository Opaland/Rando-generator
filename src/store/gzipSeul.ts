import { GpxError } from '../core/gpx.ts'
import { TAILLE_MAX_ENTREE, ZipError, looksLikeGzip, ouvrirUnGzip } from '../core/zip.ts'

/**
 * Jusqu'où un gzip déposé seul peut s'ouvrir, en octets (#1065).
 *
 * 64 Mo protègent d'un fichier taillé pour faire tomber l'onglet. Mais un gros
 * export Strava recompressé (`export.zip.gz`) les dépasse sans mentir : un ZIP
 * ne rétrécit presque pas dans un gzip. On accorde donc aussi deux fois ce qui
 * a été déposé — au jugement : la mémoire reste à la mesure du fichier choisi.
 */
export function plafondDUnGzip(depose: number): number {
  return Math.max(TAILLE_MAX_ENTREE, 2 * depose)
}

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
    const contenu = await ouvrirUnGzip(buffer, fichier.name, {
      tailleMax: plafondDUnGzip(buffer.byteLength),
    })
    return new File([contenu as BlobPart], fichier.name.replace(/\.gz$/i, ''))
  } catch (error) {
    if (error instanceof ZipError) throw new GpxError(error.message)
    throw error
  }
}
