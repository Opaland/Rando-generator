import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/**
 * L'identité de l'application installée. Le navigateur résout `id` contre
 * l'**origine**, pas contre le dossier du manifeste (W3C, « id member ») :
 * « ./ » désignait https://opaland.github.io/, et chaque application déjà
 * installée, dont l'identité était `start_url`, en devenait une autre.
 */
it('l’application installée garde l’identité de sa page de départ, dans son sous-dossier', () => {
  const adresse = 'https://exemple.test/sous-dossier/manifest.webmanifest'
  const manifeste = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
    id?: string
    start_url: string
  }
  const depart = new URL(manifeste.start_url, adresse)
  const identite = manifeste.id === undefined ? depart : new URL(manifeste.id, depart.origin)
  expect(identite.href).toBe('https://exemple.test/sous-dossier/')
})
