/**
 * Une colonne d'un `.dbf` (dBase III), l'attribut d'un shapefile : une valeur
 * par enregistrement, dans l'ordre du `.shp`. Lue en Latin-1, faute de `.cpg`.
 *
 * Ne sert qu'à la préparation, jamais dans le navigateur.
 */
export function colonneDuDbf(octets: ArrayBuffer, champ: string): string[] {
  const v = new DataView(octets)
  const texte = new TextDecoder('latin1')
  const lire = (debut: number, longueur: number) =>
    texte.decode(new Uint8Array(octets, debut, longueur)).replace(/\0.*/s, '').trim()
  const nombre = v.getUint32(4, true)
  const entete = v.getUint16(8, true)
  const taille = v.getUint16(10, true)

  // Les descripteurs de champs, de 32 octets, finissent sur un octet 13.
  let decalage = 1 // l'octet de suppression qui ouvre chaque enregistrement
  let trouve: { debut: number; longueur: number } | undefined
  for (let o = 32; o + 32 <= entete && v.getUint8(o) !== 13; o += 32) {
    const longueur = v.getUint8(o + 16)
    if (lire(o, 11) === champ) trouve = { debut: decalage, longueur }
    decalage += longueur
  }
  if (!trouve) throw new Error(`dbf : champ « ${champ} » absent`)
  const { debut, longueur } = trouve
  return Array.from({ length: nombre }, (_, i) => lire(entete + taille * i + debut, longueur))
}
