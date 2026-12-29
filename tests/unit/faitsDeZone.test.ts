import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { candidatsDesZones } from '../../scripts/claude-nuit/registre.ts'
import { ecrireLExtrait } from '../../src/core/extraitDeZone.ts'
import { LOCAL_RELATION_ID_BASE } from '../../src/core/boucles.ts'
import { candidatDeZone, faitsDeZone, texteDeZoneAAfficher } from '../../src/core/faitsDeZone.ts'
import type { Itinerary, Network } from '../../src/core/types.ts'

/** La présentation d'une zone écrite la nuit (#797). */
let suivant = 1
const itin = (network: Network, ref: string | null = null, osmRelationId = suivant++): Itinerary => ({
  osmRelationId,
  ref,
  name: null,
  network,
  ways: [{ osmWayId: osmRelationId, coords: [[4.5, 45.4], [4.51, 45.4]] }],
  totalMeters: 780,
  fetchedAt: '2026-12-27T00:00:00Z',
})

const PILAT = [
  itin('GR', 'GR 7'),
  itin('GR', 'GR7'),
  itin('GR', 'GR 42 A'),
  itin('GR'),
  itin('GRP', 'GRP 1'),
  itin('INTERNATIONAL', 'GRV'),
  itin('PR'),
  itin('PR', '12'),
  itin('INCONNU'),
]

describe('faitsDeZone', () => {
  it('compte par réseau, et n’écrit qu’une fois un GR en plusieurs morceaux', () => {
    expect(faitsDeZone('pilat', PILAT)).toEqual({
      zone: 'PNR du Pilat',
      itinerairesOpenStreetMap: 9,
      parReseau: { internationaux: 1, GR: 4, GRdePays: 1, PR: 2, sansReseauDeclare: 1 },
      numerosDeGR: ['GR 7', 'GR 42A'],
      reseauDuDepartementMontre: false,
    })
    expect(faitsDeZone('isere', []).reseauDuDepartementMontre).toBe(true)
  })

  it('lit un GR d’outre-mer, dont le numéro commence par des lettres', () => {
    expect(faitsDeZone('la-reunion', [itin('GR', 'GR R2'), itin('GR', 'GR NC1')]).numerosDeGR).toEqual(['GR NC1', 'GR R2'])
  })

  // Refs relevées dans le Loiret et en Eure-et-Loir le 29/12.
  it('range « GR 655 Est » et « GR 655 Ouest » au GR 655', () => {
    expect(faitsDeZone('loiret', [itin('GR', 'GR 655 Est'), itin('GR', 'GR 655 Ouest')]).numerosDeGR).toEqual(['GR 655'])
  })

  // L'extrait ne les porte pas ; l'application les ajoute après coup.
  it('ignore les boucles qu’une autre source ajoute à la zone affichée', () => {
    const affichee = [...PILAT, itin('LOCAL', null, LOCAL_RELATION_ID_BASE + 1)]
    expect(faitsDeZone('pilat', affichee)).toEqual(faitsDeZone('pilat', PILAT))
  })
})

describe('texteDeZoneAAfficher', () => {
  const entree = { ...candidatDeZone('pilat', PILAT), texte: 'OpenStreetMap y décrit 9 itinéraires, dont 4 tracés de GR.' }
  const fichier = { pilat: entree }

  it('rend le texte et ses sources quand la zone n’a pas bougé', () => {
    expect(texteDeZoneAAfficher(fichier, 'pilat', PILAT)).toEqual({
      texte: entree.texte,
      sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
    })
  })

  it('se tait dès qu’un fait a changé, même si les nombres du texte y sont encore', () => {
    // Un PR devenu sans réseau : 9 et 4 restent justes.
    const change = [...PILAT.slice(0, 7), itin('INCONNU'), PILAT[8] as Itinerary]
    expect(faitsDeZone('pilat', change).itinerairesOpenStreetMap).toBe(9)
    expect(texteDeZoneAAfficher(fichier, 'pilat', change)).toBeNull()
  })

  it('se tait sur un nombre inventé, une autre zone, un fichier illisible', () => {
    const faux = { pilat: { ...entree, texte: 'On y compte 25 itinéraires.' } }
    expect(texteDeZoneAAfficher(faux, 'pilat', PILAT)).toBeNull()
    expect(texteDeZoneAAfficher(fichier, 'loire', PILAT)).toBeNull()
    expect(texteDeZoneAAfficher(null, 'pilat', PILAT)).toBeNull()
    expect(texteDeZoneAAfficher({ pilat: null }, 'pilat', PILAT)).toBeNull()
  })
})

describe('candidatsDesZones', () => {
  it('présente les zones qui ont un extrait lisible, et rien d’autre', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'zones-'))
    writeFileSync(
      join(dossier, 'pilat.json'),
      ecrireLExtrait({ zoneKey: 'pilat', label: 'PNR du Pilat', fetchedAt: '2026-12-27T00:00:00Z', schema: 3, partielle: false, perdues: 0, itineraries: PILAT }),
    )
    writeFileSync(join(dossier, 'loire.json'), '<html>')
    const candidats = await candidatsDesZones(dossier)
    expect(candidats).toEqual([candidatDeZone('pilat', PILAT)])
    expect(await candidatsDesZones(join(dossier, 'absent'))).toEqual([])
  })
})
