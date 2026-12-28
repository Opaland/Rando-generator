/**
 * La section du changelog d'une version, pour le texte de sa release. Une
 * section absente est une erreur, pour ne jamais publier une release muette.
 */
export function notesDeVersion(changelog: string, version: string): string {
  const lignes = changelog.split('\n')
  const titre = `## ${version}`
  const debut = lignes.findIndex((l) => l === titre || l.startsWith(`${titre} `))
  if (debut < 0) throw new Error(`Le changelog n'a pas de section « ${titre} ».`)
  const suite = lignes.slice(debut + 1)
  const fin = suite.findIndex((l) => l.startsWith('## '))
  return suite.slice(0, fin < 0 ? undefined : fin).join('\n').trim()
}

const PARTIES = [
  ['Applicatif', 'L’application'],
  ['Moteur', 'Le moteur (calcul et données)'],
] as const

/** Rubrique du changelog → titre lu dans la release ; `null` : repliée. */
const RUBRIQUES: Record<string, 'Nouveautés' | 'Corrections' | null> = {
  'Nouveautés — features': 'Nouveautés',
  'Nouveautés — enablers': 'Nouveautés',
  'Bugs corrigés': 'Corrections',
  'Nouveautés — technical enablers': null,
}

/** Recolle une ligne coupée à sa puce ; faux s'il n'y en a pas. */
function suite(puce: { texte: string } | undefined, ligne: string): boolean {
  if (puce) puce.texte += ` ${ligne.trim()}`
  return puce !== undefined
}

/**
 * Le changelog coupe ses lignes et suit l'ordre de qui le tient ; la release
 * est lue par quelqu'un d'autre : l'application d'abord, le moteur à part,
 * rangés par type, la technique repliée.
 */
export function mettreEnForme(section: string, points: readonly string[]): string {
  const puces: { partie: string; titre: string | null; texte: string }[] = []
  let partie = ''
  let titre: string | null | undefined
  for (const ligne of section.split('\n')) {
    if (ligne.startsWith('### ')) {
      partie = ligne.slice(4)
      if (!PARTIES.some(([nom]) => nom === partie))
        throw new Error(`Partie inconnue : ${ligne}`)
      titre = undefined
    } else if (ligne.startsWith('#### ')) {
      const rubrique = RUBRIQUES[ligne.slice(5)]
      if (rubrique === undefined) throw new Error(`Rubrique inconnue : ${ligne}`)
      titre = rubrique
    } else if (ligne.startsWith('- ') && titre !== undefined)
      puces.push({ partie, titre, texte: ligne.slice(2) })
    else if (/^ {2}(?!\s*- )/.test(ligne) && suite(puces.at(-1), ligne)) continue
    // Seules la ligne vide et la mention « _Rien…_ » peuvent disparaître.
    else if (ligne.trim() && !/^_.*_$/.test(ligne))
      throw new Error(`Ligne que la release perdrait : ${ligne}`)
  }
  const liste = (p: typeof puces) => p.map((x) => `- ${x.texte}`).join('\n')

  const blocs: string[] = []
  if (points.length) blocs.push('## En bref', points.map((p) => `- ${p}`).join('\n'))
  for (const [nom, affiche] of PARTIES) {
    const siennes = puces.filter((p) => p.partie === nom && p.titre)
    if (!siennes.length) continue
    blocs.push(`## ${affiche}`)
    for (const type of ['Nouveautés', 'Corrections']) {
      const lot = siennes.filter((p) => p.titre === type)
      if (lot.length) blocs.push(`### ${type} (${lot.length})`, liste(lot))
    }
  }
  const technique = puces.filter((p) => !p.titre)
  if (technique.length)
    blocs.push(
      '## Technique',
      `<details>\n<summary>${technique.length} changement(s) sans effet à l’écran</summary>\n\n${liste(technique)}\n\n</details>`,
    )
  return blocs.join('\n\n')
}
