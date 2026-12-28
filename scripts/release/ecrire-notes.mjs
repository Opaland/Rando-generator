// Appelé par `.github/workflows/release.yml` : les notes de la version donnée.
import { readFileSync } from 'node:fs'
import { notesDeVersion } from './notes.ts'

const changelog = readFileSync('docs/CHANGELOG.md', 'utf8')
process.stdout.write(`${notesDeVersion(changelog, process.argv[2] ?? '')}\n`)
