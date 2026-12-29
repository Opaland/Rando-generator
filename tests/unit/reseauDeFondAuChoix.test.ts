import { describe, it, expect, vi, beforeEach } from 'vitest'
import { trancheZone, type DependancesZone } from '../../src/store/trancheZone.ts'

/*
  #700 (décision de Cédric, 02/12) : le réseau du Département part au choix
  de la zone, sans attendre Overpass. On n'en charge pas le fichier ici —
  l'e2e `reseau-de-fond.spec.ts` le peint pour de vrai ; on regarde **quand**
  il est demandé, et pour quelle zone.

  Overpass est retenu sans réponse : si la demande attendait sa réponse, elle
  ne partirait jamais, et le test le verrait.
*/
const demandes: (string | null)[] = []
/** Les zones dont le réseau a pu partir : leur extrait est lu, ou écarté. */
const extraitsFinis: string[] = []
const abandons: [number, string | null][] = []
vi.mock('../../src/store/reseauDeFond.ts', () => ({
  chargerReseauDeFond: (zoneKey: string | null) => {
    demandes.push(zoneKey)
    return Promise.resolve()
  },
  // Le numéro rendu est la position de la demande : 1 pour la première.
  demanderReseauDeFond: (zoneKey: string, apres: Promise<void>) => {
    void apres.then(() => extraitsFinis.push(zoneKey))
    return demandes.push(zoneKey)
  },
  abandonnerLeReseauDe: (demande: number, affichee: string | null) => {
    abandons.push([demande, affichee])
    return Promise.resolve()
  },
}))
const overpass = {
  echoue: false,
  /** Rempli quand `differe` : chaque appel attend qu'on le rejette à la main. */
  differe: false,
  enAttente: [] as ((e: Error) => void)[],
}
vi.mock('../../src/core/overpass.ts', async () => {
  const vrai = await vi.importActual<typeof import('../../src/core/overpass.ts')>(
    '../../src/core/overpass.ts',
  )
  return {
    ...vrai,
    fetchOverpass: () =>
      overpass.differe
        ? new Promise((_, rejeter) => overpass.enAttente.push(rejeter))
        : overpass.echoue
          ? Promise.reject(new Error('injoignable'))
          : new Promise(() => undefined),
  }
})

function tranche(zoneKey: string | null) {
  let etat = { zoneKey, db: null, zoneLoading: false, zoneLoadStage: null, zoneLoadBytes: 0 }
  const deps = {
    set: (partiel: object) => {
      etat = { ...etat, ...partiel }
    },
    etat: () => etat,
    baseOuverte: () => Promise.resolve(null),
    persistLastZone: () => Promise.resolve(),
    recompute: () => Promise.resolve(),
    setItineraries: () => {},
    sortirDeLaDemonstration: () => Promise.resolve(),
    oublierLesLieux: () => {},
  } as unknown as DependancesZone
  return trancheZone(deps)
}

const unTour = () => new Promise((r) => setTimeout(r, 0))

describe('le réseau de fond au choix d’une zone (#700)', () => {
  beforeEach(() => {
    demandes.length = 0
    abandons.length = 0
    extraitsFinis.length = 0
    overpass.echoue = false
    overpass.differe = false
    overpass.enAttente.length = 0
  })

  it('est demandé dès le choix, sans attendre la réponse d’Overpass', async () => {
    const actions = tranche(null)
    void actions.loadZone('isere')
    await unTour()
    expect(demandes).toEqual(['isere'])
    await vi.waitFor(() => {
      expect(extraitsFinis).toEqual(['isere'])
    })
  })

  it('passe derrière l’extrait de la zone, qui a tout le débit (#1111)', async () => {
    let rendre: (r: Response) => void = () => {}
    vi.stubGlobal('fetch', () => new Promise<Response>((r) => (rendre = r)))
    const actions = tranche(null)
    void actions.loadZone('isere')
    await unTour()
    expect(demandes).toEqual(['isere'])
    expect(extraitsFinis).toEqual([])
    rendre(new Response('', { status: 404 }))
    await vi.waitFor(() => {
      expect(extraitsFinis).toEqual(['isere'])
    })
    vi.unstubAllGlobals()
  })

  it('revient à la zone affichée quand on annule le chargement', async () => {
    const actions = tranche('loire')
    void actions.loadZone('isere')
    await unTour()
    actions.cancelZoneLoad()
    expect(demandes.at(-1)).toBe('loire')
  })

  /*
    Décision de Cédric du 02/12 : Overpass en échec sans copie, la zone
    choisie ne s'affiche pas, et son réseau est abandonné au profit de la
    zone affichée. La règle (ne pas défaire une demande plus récente) vit
    dans `reseauDeFond.ts` et y est testée ; ici, qu'elle est bien appelée.
  */
  it('abandonne le réseau de la zone choisie quand elle ne s’affiche pas', async () => {
    overpass.echoue = true
    const actions = tranche('loire')
    await actions.loadZone('isere')
    expect(abandons).toEqual([[1, 'loire']])
  })
})
