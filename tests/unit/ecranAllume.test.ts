import { describe, expect, it } from 'vitest'
import { DELAI_ENTRE_DEMANDES_MS, gardienDeLEcran } from '../../src/store/ecranAllume.ts'

/*
  #913. Le verrou d'écran est simulé : ce que ces tests tiennent, c'est quand
  on le demande, quand on le rend, et ce que l'écran en dit. Que l'écran
  d'un vrai téléphone reste allumé se vérifie dehors.
*/
function monter(options: { absent?: boolean; refuse?: boolean } = {}) {
  let visible = true
  let surVisibilite: () => void = () => undefined
  const dits: (boolean | null)[] = []
  let heure = 0
  let demandes = 0
  let refuse = options.refuse ?? false
  const verrous: { rendu: boolean; reprendre: () => void }[] = []
  let enAttente: (() => void) | null = null
  let retenir = false
  const regler = gardienDeLEcran({
    demander: options.absent
      ? null
      : async () => {
          demandes++
          if (retenir) await new Promise<void>((r) => (enAttente = r))
          if (refuse) throw new Error('refusé')
          const suites: (() => void)[] = []
          const v = {
            rendu: false,
            reprendre: () => {
              for (const suite of suites) suite()
            },
          }
          verrous.push(v)
          return {
            release: () => {
              v.rendu = true
              return Promise.resolve()
            },
            addEventListener: (_: 'release', suite: () => void) => {
              suites.push(suite)
            },
          }
        },
    pageVisible: () => visible,
    surVisibilite: (suite) => {
      surVisibilite = suite
    },
    maintenant: () => heure,
    dire: (tenu) => dits.push(tenu),
  })
  return {
    regler,
    dits,
    verrous,
    demandes: () => demandes,
    attendre: (ms: number) => {
      heure += ms
    },
    accepter: () => {
      refuse = false
    },
    cacher: () => {
      visible = false
      verrous.at(-1)?.reprendre()
      surVisibilite()
    },
    montrer: () => {
      visible = true
      surVisibilite()
    },
    retenirLaDemande: () => {
      retenir = true
    },
    laisserPasser: () => enAttente?.(),
  }
}

const tour = () => new Promise((r) => setTimeout(r, 0))

describe('gardienDeLEcran', () => {
  it('tient l’écran en marche et le rend à la pause', async () => {
    const m = monter()
    m.regler(true)
    await tour()
    expect(m.dits.at(-1)).toBe(true)
    m.regler(false)
    await tour()
    expect(m.verrous).toHaveLength(1)
    expect(m.verrous[0]!.rendu).toBe(true)
    // En pause, plus rien à dire.
    expect(m.dits.at(-1)).toBeNull()
  })

  it('le redemande au retour sur la page : le navigateur l’a repris', async () => {
    const m = monter()
    m.regler(true)
    await tour()
    m.cacher()
    await tour()
    expect(m.dits.at(-1)).toBe(false)
    expect(m.verrous).toHaveLength(1)
    m.montrer()
    await tour()
    expect(m.verrous).toHaveLength(2)
    expect(m.dits.at(-1)).toBe(true)
  })

  it('ne le redemande pas au retour si la sortie est en pause', async () => {
    const m = monter()
    m.regler(true)
    await tour()
    m.regler(false)
    m.cacher()
    m.montrer()
    await tour()
    expect(m.verrous).toHaveLength(1)
  })

  it('rend un verrou arrivé après la pause', async () => {
    const m = monter()
    m.retenirLaDemande()
    m.regler(true)
    await tour()
    m.regler(false)
    m.laisserPasser()
    await tour()
    expect(m.verrous[0]!.rendu).toBe(true)
    expect(m.dits).not.toContain(true)
  })

  it('un seul verrou même appelé à chaque position', async () => {
    const m = monter()
    m.regler(true)
    m.regler(true)
    m.montrer()
    await tour()
    m.regler(true)
    m.montrer()
    await tour()
    expect(m.verrous).toHaveLength(1)
  })

  it.each([{ absent: true }, { refuse: true }])(
    'sans verrou possible (%o), n’affirme jamais que l’écran est tenu',
    async (options) => {
      const m = monter(options)
      m.regler(true)
      await tour()
      expect(m.dits).not.toContain(true)
      expect(m.dits.at(-1)).toBe(false)
    },
  )

  it('refusé, il est redemandé en marchant — pas à chaque position', async () => {
    const m = monter({ refuse: true })
    m.regler(true)
    await tour()
    m.accepter()
    m.attendre(DELAI_ENTRE_DEMANDES_MS - 1)
    m.regler(true)
    await tour()
    expect(m.demandes()).toBe(1)
    m.attendre(1)
    m.regler(true)
    await tour()
    expect(m.demandes()).toBe(2)
    expect(m.dits.at(-1)).toBe(true)
  })

  it('repris par le navigateur page visible, il est redemandé', async () => {
    const m = monter()
    m.regler(true)
    await tour()
    m.verrous[0]!.reprendre()
    expect(m.dits.at(-1)).toBe(false)
    m.attendre(DELAI_ENTRE_DEMANDES_MS)
    m.regler(true)
    await tour()
    expect(m.verrous).toHaveLength(2)
    expect(m.dits.at(-1)).toBe(true)
  })

  it('la reprise tardive d’un ancien verrou ne fait pas oublier le nouveau', async () => {
    const m = monter()
    m.regler(true)
    await tour()
    m.regler(false)
    m.regler(true)
    await tour()
    m.verrous[0]!.reprendre()
    expect(m.dits.at(-1)).toBe(true)
    m.regler(false)
    expect(m.verrous[1]!.rendu).toBe(true)
  })
})
