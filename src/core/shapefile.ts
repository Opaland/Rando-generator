/**
 * Les polylignes d'un fichier `.shp` (spécification ESRI, juillet 1998),
 * dans les coordonnées du fichier — aucune projection ici. Issue #87.
 *
 * Le PDIPR du Rhône est livré en shapefile, et le format reste courant chez
 * les départements. Seul le `.shp` est lu : le réseau de fond ne garde que la
 * géométrie (`scripts/preparer-pdipr.mjs`). Un attribut du `.dbf`, quand il
 * décide quoi embarquer, est lu à part (`dbf.ts`).
 *
 * Ne sert qu'à la préparation, jamais dans le navigateur.
 */
const CODE_FICHIER = 9994
const POLYLIGNE = 3
const NULLE = 0

function corrompu(octet: number): Error {
  return new Error(`shapefile corrompu : enregistrement illisible à l’octet ${String(octet)}`)
}

export function lignesDuShapefile(
  octets: ArrayBuffer,
  // Par enregistrement (et non par ligne : un enregistrement peut en porter
  // plusieurs), formes nulles comprises, pour s'aligner sur le `.dbf`.
  garder: (enregistrement: number) => boolean = () => true,
): [number, number][][] {
  const v = new DataView(octets)
  if (v.byteLength < 100 || v.getInt32(0, false) !== CODE_FICHIER) {
    throw new Error('ce fichier n’est pas un shapefile')
  }
  const type = v.getInt32(32, true)
  if (type !== POLYLIGNE) {
    throw new Error(`shapefile de type ${String(type)} : seules les polylignes (3) sont lues`)
  }
  const lignes: [number, number][][] = []
  let o = 100
  let rang = -1
  while (o + 8 <= v.byteLength) {
    // La longueur est en mots de 16 bits, en-tête de 8 octets non compris.
    const longueur = v.getInt32(o + 4, false) * 2
    const c = o + 8
    // Une longueur négative ramènerait la lecture sur elle-même : la
    // préparation ne rendrait jamais la main (relecture adverse du 10/11).
    if (longueur < 4 || c + longueur > v.byteLength) throw corrompu(o)
    o = c + longueur
    rang++
    if (v.getInt32(c, true) === NULLE || !garder(rang)) continue
    if (longueur < 44) throw corrompu(c - 8)
    const nbParties = v.getInt32(c + 36, true)
    const nbPoints = v.getInt32(c + 40, true)
    const premierPoint = c + 44 + 4 * nbParties
    if (nbParties < 0 || nbPoints < 0 || premierPoint + 16 * nbPoints > o) {
      throw corrompu(c - 8)
    }
    for (let p = 0; p < nbParties; p++) {
      const debut = v.getInt32(c + 44 + 4 * p, true)
      const fin = p + 1 < nbParties ? v.getInt32(c + 48 + 4 * p, true) : nbPoints
      // Un indice de partie hors de [0, nbPoints] lisait hors de
      // l'enregistrement — jusqu'au `RangeError` de `DataView` (fuzz, #670).
      // Une partie qui finit avant de commencer ne lisait rien, elle : elle
      // rendait une ligne vide. Rejetée quand même, par choix — aucun
      // shapefile sain n'en contient, et taire la corruption d'une partie
      // laisserait importer les autres comme si de rien n'était.
      if (debut < 0 || fin < debut || fin > nbPoints) throw corrompu(c - 8)
      const ligne: [number, number][] = []
      for (let i = debut; i < fin; i++) {
        const q = premierPoint + 16 * i
        ligne.push([v.getFloat64(q, true), v.getFloat64(q + 8, true)])
      }
      lignes.push(ligne)
    }
  }
  return lignes
}
