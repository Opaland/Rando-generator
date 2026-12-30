import { describe, expect, it } from 'vitest'
import { annonceDeZone } from '../../src/core/annonceDeZone.ts'

const zone = { nom: 'PNR du Pilat', itineraires: 3 }
const base = { chargement: false, choixHorsDAtteinte: false, erreur: null, zone: null }

describe('annonceDeZone', () => {
  it('se tait sans zone', () => {
    expect(annonceDeZone(base)).toBe('')
  })

  it('dit la zone affichée, au singulier comme au pluriel', () => {
    expect(annonceDeZone({ ...base, zone })).toBe('Zone affichée : PNR du Pilat, 3 itinéraires')
    expect(annonceDeZone({ ...base, zone: { ...zone, itineraires: 1 } })).toBe(
      'Zone affichée : PNR du Pilat, 1 itinéraire',
    )
  })

  it('dit l’attente quand le choix de zone est hors d’atteinte, et elle seule', () => {
    const attente = { ...base, chargement: true, zone }
    expect(annonceDeZone({ ...attente, choixHorsDAtteinte: true })).toBe('Chargement de la zone…')
    // À portée, l'avis visible porte déjà un rôle « status ».
    expect(annonceDeZone(attente)).toBe('')
  })

  it('dit l’échec quand son alerte est hors d’atteinte', () => {
    const echec = { ...base, erreur: 'Zone introuvable.', zone }
    expect(annonceDeZone({ ...echec, choixHorsDAtteinte: true })).toBe('Zone introuvable.')
    expect(annonceDeZone(echec)).toBe('Zone affichée : PNR du Pilat, 3 itinéraires')
  })
})
