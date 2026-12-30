/**
 * Le texte d'un fichier déposé, dans l'encodage où il a été écrit.
 *
 * Tout était lu en UTF-8. Un GPX en UTF-16 — ce qu'écrivent des logiciels
 * Windows — était refusé (« ni un GPX, ni un FIT, ni un TCX »), et la source
 * déclarée dans un fichier ISO-8859-1 perdait ses accents.
 *
 * Trois indices, du plus sûr au moins sûr : la marque d'ordre des octets, la
 * place des octets nuls autour du premier caractère, puis ce que le XML
 * déclare. Une déclaration « UTF-16 » que les octets démentent ne compte pas.
 */
export function texteDuFichier(buffer: ArrayBuffer): string {
  return new TextDecoder(encodageDe(new Uint8Array(buffer))).decode(buffer)
}

function encodageDe(octets: Uint8Array): string {
  const [a, b] = octets
  if ((a === 0xff && b === 0xfe) || (a !== 0 && b === 0)) return 'utf-16le'
  if ((a === 0xfe && b === 0xff) || (a === 0 && b !== 0 && b !== undefined)) return 'utf-16be'
  const declare = /^\s*<\?xml[^>]*\sencoding\s*=\s*["']([\w.:-]+)["']/.exec(
    String.fromCharCode(...octets.subarray(0, 200)),
  )?.[1]
  if (declare === undefined || /^utf-?16/i.test(declare)) return 'utf-8'
  try {
    return new TextDecoder(declare).encoding
  } catch {
    return 'utf-8' // un nom d'encodage inconnu
  }
}
