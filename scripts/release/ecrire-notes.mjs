// Appelé par `.github/workflows/release.yml` : les notes de la version donnée.
import { readFileSync } from 'node:fs'
import { NOUVEAUTES, VERSION } from '../../src/core/version.ts'
import { mettreEnForme, notesDeVersion } from './notes.ts'

const changelog = readFileSync('docs/CHANGELOG.md', 'utf8')
const version = process.argv[2] ?? ''
const points = version === VERSION ? NOUVEAUTES : []
process.stdout.write(`${mettreEnForme(notesDeVersion(changelog, version), points)}\n`)
