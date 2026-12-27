import { describe, it, expect } from 'vitest'
import swSource from '../../public/sw.js?raw'

/**
 * Une mise à jour ratée ne ferme pas l'application hors ligne (#1001).
 *
 * L'installation se disait réussie quoi qu'il arrive au précache, puis
 * l'activation supprimait l'ancien cache. Sur le réseau d'un parking, la
 * nouvelle version remplaçait une application complète par rien.
 *
 * Le vrai `public/sw.js` est évalué, avec des caches en mémoire et un réseau
 * qu'on règle : c'est la suite « installer, activer, partir hors ligne » qui
 * est éprouvée, et non une de ses lignes.
 */
const SITE = 'https://exemple.test/'
const absolue = (url: string) => new URL(url, SITE).href

interface Requete {
  url: string
  method: string
  mode?: string
}
type Reponse = { ok: boolean; corps: string; clone: () => Reponse }
const reponse = (corps: string): Reponse => ({ ok: true, corps, clone: () => reponse(corps) })

/** Le stockage du navigateur : il survit d'une version à l'autre. */
function navigateur() {
  const noms = new Map<string, Map<string, Reponse>>()
  let reseau: (url: string) => Reponse | null = () => null
  const chercher = (r: string | Requete) => {
    const recue = reseau(absolue(typeof r === 'string' ? r : r.url))
    return recue ? Promise.resolve(recue) : Promise.reject(new TypeError('hors ligne'))
  }
  const caches = {
    keys: () => Promise.resolve([...noms.keys()]),
    delete: (nom: string) => Promise.resolve(noms.delete(nom)),
    open: (nom: string) => {
      const contenu = noms.get(nom) ?? new Map<string, Reponse>()
      noms.set(nom, contenu)
      const cle = (r: string | Requete) => absolue(typeof r === 'string' ? r : r.url)
      return Promise.resolve({
        add: async (url: string) => {
          contenu.set(absolue(url), await chercher(url))
        },
        put: (r: Requete, v: Reponse) => Promise.resolve(void contenu.set(cle(r), v)),
        match: (r: string | Requete) => Promise.resolve(contenu.get(cle(r))),
      })
    },
  }

  /** Une version du service worker, telle que la construction la livre. */
  function version(empreinte: string, fichiers: string[]) {
    const ecouteurs = new Map<string, (e: unknown) => void>()
    const self = {
      __PRECACHE__: [] as string[],
      location: { origin: 'https://exemple.test', href: `${SITE}sw.js` },
      addEventListener: (type: string, f: (e: unknown) => void) => ecouteurs.set(type, f),
      skipWaiting: () => Promise.resolve(),
      clients: { matchAll: () => Promise.resolve([]), claim: () => Promise.resolve() },
    }
    const source = swSource
      .replace('__EMPREINTE__', empreinte)
      .replace('self.__PRECACHE__ = []', `self.__PRECACHE__ = ${JSON.stringify(fichiers)}`)
    // Même dérogation que dans `swPrecharger.test.ts` : le fichier du dépôt.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    ;(new Function('self', 'caches', 'fetch', 'Request', source) as (...a: unknown[]) => void)(
      self,
      caches,
      chercher,
      undefined,
    )
    const attendre = async (type: string) => {
      let fini: Promise<unknown> = Promise.resolve()
      ecouteurs.get(type)?.({ waitUntil: (p: Promise<unknown>) => (fini = p) })
      await fini
    }
    return {
      /** Comme le navigateur : une installation en échec n'est pas activée. */
      async livrer(): Promise<boolean> {
        try {
          await attendre('install')
        } catch {
          return false
        }
        await attendre('activate')
        return true
      },
      async demander(url: string, mode = 'no-cors'): Promise<string> {
        let recue: Promise<Reponse> | null = null
        ecouteurs.get('fetch')?.({
          request: { url: absolue(url), method: 'GET', mode },
          respondWith: (p: Promise<Reponse>) => (recue = p),
        })
        try {
          return (await (recue as Promise<Reponse> | null))?.corps ?? 'rien'
        } catch {
          return 'échec'
        }
      },
    }
  }
  return {
    version,
    regler: (f: (url: string) => Reponse | null) => {
      reseau = f
    },
  }
}

const V1 = ['./', './index.html', './icon.svg', './assets/index-v1.js', './assets/MapView-v1.js']
const V2 = ['./', './index.html', './icon.svg', './assets/index-v2.js', './assets/MapView-v2.js']
const servir = (v: string) => (url: string) => reponse(`${url.split('/').at(-1) ?? ''}@${v}`)

async function appliV1() {
  const nav = navigateur()
  nav.regler(servir('v1'))
  const v1 = nav.version('v1', V1)
  expect(await v1.livrer()).toBe(true)
  return { nav, v1 }
}

describe('une mise à jour du service worker (#1001)', () => {
  it.each([
    ['tout manque', () => true],
    ['la page manque', (url: string) => url === SITE],
    ['un script manque', (url: string) => url.includes('MapView-v2')],
  ])('ne s’installe pas à moitié, et l’ancienne s’ouvre encore : %s', async (_, manque) => {
    const { nav, v1 } = await appliV1()
    nav.regler((url) => (manque(url) ? null : servir('v2')(url)))
    expect(await nav.version('v2', V2).livrer()).toBe(false)

    nav.regler(() => null)
    expect(await v1.demander('./', 'navigate')).toBe('@v1')
    expect(await v1.demander('./assets/MapView-v1.js')).toBe('MapView-v1.js@v1')
  })

  it('s’installe quand il ne manque qu’une image, et fait le ménage', async () => {
    const { nav, v1 } = await appliV1()
    nav.regler((url) => (url.endsWith('icon.svg') ? null : servir('v2')(url)))
    const v2 = nav.version('v2', V2)
    expect(await v2.livrer()).toBe(true)

    nav.regler(() => null)
    expect(await v2.demander('./', 'navigate')).toBe('@v2')
    expect(await v1.demander('./assets/index-v1.js')).toBe('échec')
  })

  it('l’ancienne ne range pas la nouvelle page sur la sienne, dont elle n’a pas les scripts', async () => {
    const { nav, v1 } = await appliV1()
    nav.regler(servir('v2'))
    expect(await v1.demander('./', 'navigate')).toBe('@v2')

    nav.regler(() => null)
    expect(await v1.demander('./', 'navigate')).toBe('@v1')
  })

  it('range quand même ce que le précache n’avait pas pu prendre', async () => {
    const nav = navigateur()
    nav.regler((url) => (url.endsWith('icon.svg') ? null : servir('v1')(url)))
    const v1 = nav.version('v1', V1)
    expect(await v1.livrer()).toBe(true)
    nav.regler(servir('v1'))
    await v1.demander('./icon.svg')

    nav.regler(() => null)
    expect(await v1.demander('./icon.svg')).toBe('icon.svg@v1')
  })
})
