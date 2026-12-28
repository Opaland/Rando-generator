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
