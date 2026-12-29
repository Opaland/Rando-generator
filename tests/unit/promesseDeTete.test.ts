import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * La promesse de tête nomme son exception (#840).
 *
 * « Aucune trace ne quitte votre appareil » était écrit sur cinq surfaces,
 * alors que la forme d'un itinéraire importé ou tracé part vers Overpass et
 * vers l'altimétrie de l'IGN. Décision de Cédric du 29/12 : la phrase le dit.
 * Partout, et c'est ce que ce test tient (CLAUDE.md §3).
 */
const SURFACES = [
  'src/App.tsx',
  'src/components/About.tsx',
  'README.md',
  'public/pourquoi.html',
  'index.html',
]

function texte(fichier: string): string {
  return readFileSync(fichier, 'utf8')
    .replace(/&nbsp;/g, ' ')
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
}

describe('la promesse de tête', () => {
  it.each(SURFACES)('%s dit la promesse et son exception dans la même phrase', (fichier) => {
    expect(texte(fichier)).toMatch(
      /aucune de vos sorties ne quitte votre appareil[^.]*la forme d'un itinéraire que vous importez ou tracez, si\b/i,
    )
  })

  // Le manifeste et les métadonnées sont ce qu'on lit avant d'ouvrir le site :
  // trop courts pour l'exception, ils ne promettent que pour les sorties.
  it.each([...SURFACES, 'public/manifest.webmanifest'])('%s ne garde pas l’ancienne formule', (fichier) => {
    expect(texte(fichier)).not.toMatch(
      /vos traces ne quittent jamais|aucune trace ne part|aucune trace, aucun identifiant|vos traces ne sont envoyées nulle part|vos données restent|100 % local/i,
    )
  })
})
