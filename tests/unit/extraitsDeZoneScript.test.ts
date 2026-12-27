// @vitest-environment node
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { relireLExtrait } from '../../src/core/extraitDeZone.ts'

/**
 * Le premier passage réel a rendu zéro zone sur trente-deux (27/12) :
 * overpass-api.de refuse un client qui ne se nomme pas, et le second miroir
 * demandait deux secondes que le script n'attendait pas. Le faux serveur
 * d'ici fait les deux, là où celui de l'essai à la main acceptait tout.
 */
describe('le script des extraits face à un serveur comme Overpass', () => {
  let serveur: Server
  let dossier: string
  let adresse: string
  let refus: number

  beforeEach(async () => {
    dossier = mkdtempSync(join(tmpdir(), 'extraits-'))
    refus = 0
    serveur = createServer((requete, reponse) => {
      if (!requete.headers['user-agent']?.startsWith('Sentiers')) {
        reponse.writeHead(406).end()
      } else if (refus++ === 0) {
        reponse.writeHead(429, { 'Retry-After': '1' }).end()
      } else {
        reponse.writeHead(200, { 'Content-Type': 'application/json' })
        reponse.end(readFileSync('tests/fixtures/overpass/pilat.json'))
      }
    })
    await new Promise<void>((pret) => serveur.listen(0, '127.0.0.1', pret))
    adresse = `http://127.0.0.1:${String((serveur.address() as AddressInfo).port)}/`
  })

  afterEach(async () => {
    serveur.close()
    await rm(dossier, { recursive: true, force: true })
  })

  it('se nomme, attend le délai demandé, et obtient la zone du premier coup', async () => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ['scripts/extraits-de-zone.mjs', 'extraire', dossier, 'pilat'],
      { env: { ...process.env, EXTRAITS_MIROIR: adresse, EXTRAITS_PAUSE_MS: '0' } },
    )
    expect(stdout).not.toContain('à redemander')
    const extrait = relireLExtrait(readFileSync(join(dossier, 'pilat.json'), 'utf8'), 'pilat')
    expect(extrait?.itineraries.length).toBeGreaterThan(0)
  }, 30_000)
})
