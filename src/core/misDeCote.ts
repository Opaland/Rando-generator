/** Un fichier que l'import n'a pas ajouté de lui-même, et pourquoi. */
interface MisDeCote {
  /** Le fichier dont l'empreinte coïncide (#165), ou `null`. */
  ressembleA: string | null
  /** Le sport que le fichier déclare, quand ce n'est pas à pied (#910). */
  autreSport?: string
}

/** La raison, derrière le nom du fichier. */
export function raisonDeLaMise({
  filename,
  ressembleA,
  autreSport,
}: MisDeCote & { filename: string }): string {
  if (autreSport !== undefined) return `sport déclaré : ${autreSport}`
  // « x.gpx ressemble à « x.gpx » » n'apprenait rien (#985).
  return ressembleA === filename
    ? 'ressemble à une sortie du même nom'
    : `ressemble à « ${ressembleA ?? ''} »`
}

/** La phrase au-dessus de la liste. */
export function phraseDesMisDeCote(fichiers: readonly MisDeCote[]): string {
  const n = fichiers.length
  const sports = fichiers.filter((f) => f.autreSport !== undefined).length
  if (sports === 0) {
    return n === 1
      ? 'Un fichier ressemble à une sortie déjà importée.'
      : `${String(n)} fichiers ressemblent à des sorties déjà importées.`
  }
  if (sports === n) {
    return n === 1
      ? 'Un fichier vient d’un autre sport. Sentiers compte ce qui est fait à pied.'
      : `${String(n)} fichiers viennent d’un autre sport. Sentiers compte ce qui est fait à pied.`
  }
  return `${String(n)} fichiers n’ont pas été ajoutés : une sortie déjà importée, ou un autre sport que la marche.`
}
