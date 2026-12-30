import { describe, it, expect, vi, afterEach } from 'vitest'
import jeuIsere from '../../public/data/pdipr-isere.json?raw'
import jeuAin from '../../public/data/pdipr-ain.json?raw'
import jeuRhone from '../../public/data/pdipr-rhone.json?raw'
import jeuPuyDeDome from '../../public/data/pdipr-puy-de-dome.json?raw'
import jeuHauteSavoie from '../../public/data/pdipr-haute-savoie.json?raw'
import jeuSavoie from '../../public/data/pdipr-savoie.json?raw'
import jeuAllier from '../../public/data/pdipr-allier.json?raw'
import jeuHauteGaronne from '../../public/data/pdipr-haute-garonne.json?raw'
import jeuGers from '../../public/data/pdipr-gers.json?raw'
import jeuLoiret from '../../public/data/pdipr-loiret.json?raw'
import jeuAlpesDeHauteProvence from '../../public/data/pdipr-alpes-de-haute-provence.json?raw'
import jeuDoubs from '../../public/data/pdipr-doubs.json?raw'
import jeuEureEtLoir from '../../public/data/pdipr-eure-et-loir.json?raw'
import jeuHautsDeSeine from '../../public/data/pdipr-hauts-de-seine.json?raw'
import jeuDordogne from '../../public/data/pdipr-dordogne.json?raw'
import jeuCotesDArmor from '../../public/data/pdipr-cotes-d-armor.json?raw'
import jeuFinistere from '../../public/data/pdipr-finistere.json?raw'
import jeuDrome from '../../public/data/pdipr-drome.json?raw'
import jeuCalvados from '../../public/data/pdipr-calvados.json?raw'
import jeuSaoneEtLoire from '../../public/data/pdipr-saone-et-loire.json?raw'
import jeuLoirEtCher from '../../public/data/pdipr-loir-et-cher.json?raw'
import jeuPasDeCalais from '../../public/data/pdipr-pas-de-calais.json?raw'
import jeuPyreneesAtlantiques from '../../public/data/pdipr-pyrenees-atlantiques.json?raw'
import jeuMaineEtLoire from '../../public/data/pdipr-maine-et-loire.json?raw'
import jeuIndreEtLoire from '../../public/data/pdipr-indre-et-loire.json?raw'
import jeuHerault from '../../public/data/pdipr-herault.json?raw'
import jeuCharente from '../../public/data/pdipr-charente.json?raw'
import jeuLoireAtlantique from '../../public/data/pdipr-loire-atlantique.json?raw'
import jeuGard from '../../public/data/pdipr-gard.json?raw'
import { jeuPdiprPour, parseReseauPdipr } from '../../src/core/pdipr.ts'
import { parseBouclesGeoJSON } from '../../src/core/boucles.ts'
import { parseGrNordGeoJSON } from '../../src/core/grNord.ts'

/**
 * Le réseau de fond PDIPR (#87) : téléchargé seulement pour la zone qui le
 * couvre, mémorisé une fois, jamais mémorisé quand il échoue, et jamais
 * appliqué pour une zone qu'on a quittée entre-temps.
 */
const UN_TRONCON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'MultiLineString',
        coordinates: [
          [
            [5.7, 45.1],
            [5.71, 45.11],
          ],
        ],
      },
    },
  ],
}

async function moduleFrais() {
  vi.resetModules()
  return import('../../src/store/reseauDeFond.ts')
}

function fetchQuiRend(corps: unknown, ok = true) {
  const appel = vi.fn(() =>
    Promise.resolve({ ok, json: () => Promise.resolve(corps) } as Response),
  )
  vi.stubGlobal('fetch', appel)
  return appel
}

describe('chargerReseauDeFond', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ne télécharge rien pour une zone qu’aucun PDIPR ne couvre', async () => {
    const appel = fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('loire')
    await chargerReseauDeFond(null)
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
    expect(appel).not.toHaveBeenCalled()
  })

  it('télécharge le jeu de l’Isère une seule fois pour toute la session', async () => {
    const appel = fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    expect(useReseauDeFond.getState().reseau.features).toHaveLength(1)
    await chargerReseauDeFond('loire')
    await chargerReseauDeFond('isere')
    expect(appel).toHaveBeenCalledTimes(1)
    expect(String(appel.mock.calls[0])).toContain('data/pdipr-isere.json')
  })

  /*
    #668 : le crédit du Département suit le réseau **reçu**, comme la
    légende — pas la zone qui pourrait en avoir un. Hors ligne, rien n'est
    peint et rien n'est crédité.
  */
  it('publie le crédit du Département avec son réseau, et l’efface en changeant de zone', async () => {
    fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    expect(useReseauDeFond.getState().attribution).toContain("Département de l’Isère")
    const loire = chargerReseauDeFond('loire')
    expect(useReseauDeFond.getState().attribution).toBeNull()
    await loire
    expect(useReseauDeFond.getState().attribution).toBeNull()
  })

  it('ne crédite rien quand le réseau n’a pas pu venir', async () => {
    fetchQuiRend(null, false)
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    expect(useReseauDeFond.getState().attribution).toBeNull()
  })

  it('efface l’Isère dès qu’on change de zone', async () => {
    fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    // Lu avant que la demande pour la Loire ne se résolve : attendre la fin
    // rendrait ce test vert pour une autre raison — la réponse vide de la
    // Loire efface de toute façon l'Isère, mais trop tard pour la carte.
    const loire = chargerReseauDeFond('loire')
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
    await loire
  })

  it('n’applique pas une réponse arrivée après qu’on a quitté la zone', async () => {
    let livrer: (corps: unknown) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            livrer = (corps) => {
              resolve({ ok: true, json: () => Promise.resolve(corps) } as Response)
            }
          }),
      ),
    )
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    const isere = chargerReseauDeFond('isere')
    await chargerReseauDeFond('loire')
    livrer(UN_TRONCON)
    await isere
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
  })

  it('retente après un échec plutôt que de mémoriser un réseau vide', async () => {
    // Hors ligne au premier chargement : la couche serait sinon absente
    // pour toute la session.
    const appel = fetchQuiRend(null, false)
    const { chargerReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    await chargerReseauDeFond('isere')
    expect(appel).toHaveBeenCalledTimes(2)
  })

  it('traite un fetch qui rejette comme un échec, sans lever', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('hors ligne'))),
    )
    const { chargerReseauDeFond, useReseauDeFond } = await moduleFrais()
    await expect(chargerReseauDeFond('isere')).resolves.toBeUndefined()
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
  })
})

describe('les trois analyseurs embarqués lisent un échec comme une donnée vide', () => {
  /*
    `memoriserJson` (src/store/sourcesLocales.ts) fait passer un échec de
    téléchargement par l'analyseur, sous la forme de `null`, et compte sur
    lui pour rendre un résultat vide sans lever (§4bis : ce « parce que » se
    vérifie).
  */
  it('boucles, GR Nord et PDIPR', () => {
    expect(parseBouclesGeoJSON(null, '2026-10-18T00:00:00Z')).toEqual([])
    expect(parseGrNordGeoJSON(null, '2026-10-18T00:00:00Z')).toEqual([])
    const emprise = { ouest: 5, est: 6, sud: 45, nord: 46 }
    expect(parseReseauPdipr(null, emprise).features).toEqual([])
  })
})

describe('le jeu embarqué de l’Isère', () => {
  /*
    Garde la donnée livrée, pas seulement le code : un export reprojeté en
    Lambert 93 ou tronqué par le script de préparation rendrait une couche
    vide sans que rien ne le dise.
  */
  const brut = JSON.parse(jeuIsere) as {
    features: { geometry: { coordinates: unknown[] } }[]
  }
  // Lu dans chaque test, pas à la collecte : voir l'en-tête de pdipr.test.ts.
  const lire = () => {
    const jeu = jeuPdiprPour('isere')
    expect(jeu, 'la zone Isère ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en tronçons, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(10_000)
  })

  it('n’embarque aucun tronçon que la lecture écarterait', () => {
    // Le script de préparation passe par la même règle : si le fichier
    // livré contenait des lignes hors emprise (l'amas de Grenoble-Alpes
    // Métropole au large de l'Afrique), ce seraient des octets téléchargés
    // pour rien — et le signe que le script ne filtre plus.
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })
})

describe('le jeu embarqué de l’Ain', () => {
  /*
    Revue du sprint 2 (21/10) : seule l'Isère avait un test de sa donnée
    livrée. 531 lignes le 21/10 — les 480 boucles diffusables, certaines en
    plusieurs parties : « des centaines » suffit à dire que le jeu est
    arrivé entier, sans épingler un chiffre qui changera à la prochaine
    extraction.
  */
  const brut = JSON.parse(jeuAin) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('ain')
    expect(jeu, 'la zone Ain ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par centaines', () => {
    expect(lire().features.length).toBeGreaterThan(400)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de l'Ain.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Rhône', () => {
  /*
    Reçu du Département par courriel le 06/11, en Lambert-93 (#87) :
    12 623 lignes le 09/11. « Des milliers » dit que le jeu est arrivé
    entier sans épingler un chiffre que la prochaine livraison changera ;
    l'emprise dit qu'il a été reprojeté — une coordonnée restée en mètres
    Lambert serait écartée, et le compte tomberait à zéro.
  */
  const brut = JSON.parse(jeuRhone) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('rhone')
    expect(jeu, 'la zone Rhône ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(10_000)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département du Rhône.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Puy-de-Dôme', () => {
  /*
    Le WFS du CRAIG, le 10/11 (#87) : 442 itinéraires, 745 lignes (un
    itinéraire peut avoir plusieurs parties). « Des centaines » dit que le
    jeu est arrivé entier sans épingler le compte de la prochaine
    extraction ; l'emprise dit qu'il est en degrés — un export resté en
    Lambert-93 serait écarté en entier.
  */
  const brut = JSON.parse(jeuPuyDeDome) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('puy-de-dome')
    expect(jeu, 'la zone Puy-de-Dôme ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par centaines', () => {
    expect(lire().features.length).toBeGreaterThan(600)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient, mention obligatoire comprise', () => {
    expect(brut.source).toMatch(/Département du Puy-de-Dôme \(CD63-2026\).*Licence Ouverte 1\.0/)
  })
})

describe('le jeu embarqué de la Haute-Savoie', () => {
  /*
    Le shapefile 2023 du Conseil départemental (data.gouv.fr, LO 2.0), le
    23/11 : 14 617 lignes. « Des milliers » dit que le jeu est arrivé
    entier ; l'emprise dit qu'il a été reprojeté — une coordonnée restée en
    mètres Lambert serait écartée, et le compte tomberait à zéro.
  */
  const brut = JSON.parse(jeuHauteSavoie) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('haute-savoie')
    expect(jeu, 'la zone Haute-Savoie ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(10_000)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de la Haute-Savoie.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué de la Savoie', () => {
  /*
    Le KML du Département (data.gouv.fr, LO 1.0, 26/01/2022), le 23/11 :
    4 289 lignes. KML est en WGS84 : rien n'est reprojeté, et l'emprise dit
    seulement qu'aucun point n'a été lu de travers (une latitude prise pour
    une longitude tomberait hors de la Savoie).
  */
  const brut = JSON.parse(jeuSavoie) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('savoie')
    expect(jeu, 'la zone Savoie ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(4_000)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de la Savoie.*Licence Ouverte 1\.0/)
  })

  /*
    #700, décision de Cédric du 02/12 : le réseau part au choix de la zone,
    sans attendre Overpass. Si la zone choisie ne s'affiche pas (Overpass en
    échec sans copie, chargement dépassé par un autre), réseau, légende et
    crédit reviennent à la zone affichée : l'écran ne nomme jamais un
    Département dont la zone n'est pas à l'écran (mesuré par la relecture :
    la Loire affichée, l'Isère créditée).
  */
  it('revient à la zone affichée quand la zone choisie ne s’affiche pas', async () => {
    fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, demanderReseauDeFond, abandonnerLeReseauDe, useReseauDeFond } =
      await moduleFrais()
    await chargerReseauDeFond('loire')
    const demande = demanderReseauDeFond('isere', Promise.resolve())
    await vi.waitFor(() => {
      expect(useReseauDeFond.getState().attribution).toContain("Département de l’Isère")
    })
    await abandonnerLeReseauDe(demande, 'loire')
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
    expect(useReseauDeFond.getState().attribution).toBeNull()
  })

  /*
    #1111 : ensemble, l'extrait et ce fond se partageaient le débit d'un réseau
    lent. L'ancien réseau s'efface pourtant tout de suite, lui.
  */
  it('ne télécharge rien avant la fin de l’extrait, ni pour une zone quittée', async () => {
    const appels = fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, demanderReseauDeFond, useReseauDeFond } = await moduleFrais()
    await chargerReseauDeFond('isere')
    let finir = () => {}
    demanderReseauDeFond('ain', new Promise<void>((lu) => (finir = lu)))
    await Promise.resolve()
    expect(useReseauDeFond.getState().reseau.features).toEqual([])
    expect(appels).toHaveBeenCalledTimes(1)
    await chargerReseauDeFond('loire')
    finir()
    await new Promise((r) => setTimeout(r, 0))
    expect(appels).toHaveBeenCalledTimes(1)
  })

  it('ne touche à rien quand la zone choisie est celle qui s’affiche', async () => {
    fetchQuiRend(UN_TRONCON)
    const { demanderReseauDeFond, abandonnerLeReseauDe, useReseauDeFond } = await moduleFrais()
    const demande = demanderReseauDeFond('isere', Promise.resolve())
    await vi.waitFor(() => {
      expect(useReseauDeFond.getState().reseau.features).toHaveLength(1)
    })
    await abandonnerLeReseauDe(demande, 'isere')
    expect(useReseauDeFond.getState().reseau.features).toHaveLength(1)
  })

  /*
    #717 : la même zone re-choisie est une demande plus récente, elle aussi.
    Une garde qui comparait les zones laissait la réponse périmée de la
    première demande effacer la seconde.
  */
  it('ne défait pas la même zone re-choisie depuis', async () => {
    fetchQuiRend(UN_TRONCON)
    const { chargerReseauDeFond, demanderReseauDeFond, abandonnerLeReseauDe, useReseauDeFond } =
      await moduleFrais()
    const premiere = demanderReseauDeFond('isere', Promise.resolve())
    await chargerReseauDeFond('loire')
    demanderReseauDeFond('isere', Promise.resolve())
    await vi.waitFor(() => {
      expect(useReseauDeFond.getState().reseau.features).toHaveLength(1)
    })
    await abandonnerLeReseauDe(premiere, 'loire')
    expect(useReseauDeFond.getState().reseau.features).toHaveLength(1)
  })

  it('ne défait pas une demande plus récente que la zone abandonnée', async () => {
    // L'Isère est dépassée par l'Ain avant qu'Overpass ne réponde pour
    // elle : revenir à la Loire effacerait l'Ain, qu'on vient de choisir.
    // Un tronçon par jeu, chacun dans son emprise, que le filtre garde ;
    // celui de l'Ain diffusable, sa règle `retenir` ne jouant qu'à la
    // préparation (`core/pdipr.ts`).
    const tronconDe = (lon: number, lat: number) => ({
      ...UN_TRONCON,
      features: [
        {
          ...UN_TRONCON.features[0],
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              [
                [lon, lat],
                [lon + 0.01, lat + 0.01],
              ],
            ],
          },
        },
      ],
    })
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve(url.includes('ain') ? tronconDe(5.3, 46.1) : tronconDe(5.7, 45.1)),
        } as Response),
      ),
    )
    const { demanderReseauDeFond, abandonnerLeReseauDe, useReseauDeFond } = await moduleFrais()
    const isere = demanderReseauDeFond('isere', Promise.resolve())
    demanderReseauDeFond('ain', Promise.resolve())
    await vi.waitFor(() => {
      expect(useReseauDeFond.getState().attribution).toContain("Département de l’Ain")
    })
    await abandonnerLeReseauDe(isere, 'loire')
    expect(useReseauDeFond.getState().attribution).toContain("Département de l’Ain")
  })
})

describe('le jeu embarqué de l’Allier', () => {
  /*
    La copie 2020 du shapefile du Département (data.gouv.fr, publiée par
    Madada en LO 2.0), le 02/12 : 6 280 lignes. L'emprise dit qu'il a été
    reprojeté — une coordonnée restée en mètres Lambert serait écartée.
  */
  const brut = JSON.parse(jeuAllier) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('allier')
    expect(jeu, 'la zone Allier ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(6_000)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de l'Allier.*2020.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué de la Haute-Garonne', () => {
  /*
    L'export GeoJSON du portail du Conseil départemental (LO 2.0), le 07/12 :
    2 478 lignes. L'emprise dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuHauteGaronne) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('haute-garonne')
    expect(jeu, 'la zone Haute-Garonne ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par milliers', () => {
    expect(lire().features.length).toBeGreaterThan(2_000)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de la Haute-Garonne.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Gers', () => {
  /*
    L'export GeoJSON du portail du Département (LO 2.0), le 08/12 : 714
    lignes. L'emprise dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuGers) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('gers')
    expect(jeu, 'la zone Gers ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par centaines', () => {
    expect(lire().features.length).toBeGreaterThan(600)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département du Gers.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Loiret', () => {
  /*
    Le shapefile du Département (data.gouv.fr, LO 2.0), le 10/12 : 475
    lignes. L'emprise dit qu'il a été reprojeté — une coordonnée restée en
    mètres Lambert serait écartée.
  */
  const brut = JSON.parse(jeuLoiret) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('loiret')
    expect(jeu, 'la zone Loiret ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par centaines', () => {
    expect(lire().features.length).toBeGreaterThan(400)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département du Loiret.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué des Alpes-de-Haute-Provence', () => {
  /*
    L'export WFS de datasud (EPSG:4326, LO 2.0), le 10/12 : 88 parcours, une
    ligne chacun. L'emprise dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuAlpesDeHauteProvence) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('alpes-de-haute-provence')
    expect(jeu, 'la zone Alpes-de-Haute-Provence ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par dizaines', () => {
    expect(lire().features.length).toBeGreaterThan(80)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département des Alpes-de-Haute-Provence.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Doubs', () => {
  /*
    L'export GeoJSON du portail du Département (WGS84, ODbL), le 11/12 :
    cinq objets, 1 721 lignes. L'emprise dit qu'aucun point n'a été lu de
    travers.
  */
  const brut = JSON.parse(jeuDoubs) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('doubs')
    expect(jeu, 'la zone Doubs ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes, par centaines', () => {
    expect(lire().features.length).toBeGreaterThan(1500)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient, et sous quelle licence', () => {
    expect(brut.source).toMatch(/Département du Doubs.*ODbL/)
  })
})

describe('le jeu embarqué de l’Eure-et-Loir', () => {
  /*
    L'export GeoJSON du portail du Département (WGS84, LO 2.0), le 14/12 :
    2 301 tronçons, que la préparation rassemble en un seul MultiLineString.
    L'emprise dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuEureEtLoir) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('eure-et-loir')
    expect(jeu, 'la zone Eure-et-Loir ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 2 301 tronçons du producteur', () => {
    expect(lire().features).toHaveLength(2301)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département d'Eure-et-Loir.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué des Hauts-de-Seine', () => {
  /*
    L'export GeoJSON du portail du Département (WGS84, LO 1.0), le 15/12 :
    1 549 tronçons, que la préparation rassemble en un seul MultiLineString.
    L'emprise dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuHautsDeSeine) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('hauts-de-seine')
    expect(jeu, 'la zone Hauts-de-Seine ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 1 549 tronçons du producteur', () => {
    expect(lire().features).toHaveLength(1549)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département des Hauts-de-Seine.*Licence Ouverte 1\.0/)
  })
})

describe('le jeu embarqué du Gard', () => {
  /*
    Les trois GeoJSON du Département (PR, GR de Pays, GR ; LO 2.0), le
    16/12 : 91 itinéraires, 953 lignes, publiées en Lambert-93 et
    reprojetées. L'emprise dit qu'aucun point n'a été lu de travers — une
    reprojection oubliée les mettrait à des millions de degrés.
  */
  const brut = JSON.parse(jeuGard) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('gard')
    expect(jeu, 'la zone Gard ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 953 du producteur', () => {
    expect(lire().features).toHaveLength(953)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département du Gard.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué de la Dordogne', () => {
  /*
    Les deux GeoJSON du Conseil départemental (boucles et liaisons, WGS84,
    LO 2.0), le 21/12 : 848 objets de boucles (dont 4 tracés sans type,
    #881) et 844 liaisons, 2 959 lignes. L'emprise
    dit qu'aucun point n'a été lu de travers.
  */
  const brut = JSON.parse(jeuDordogne) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('dordogne')
    expect(jeu, 'la zone Dordogne ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 2 959 des boucles et des liaisons', () => {
    expect(lire().features).toHaveLength(2959)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département de la Dordogne.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué des Côtes-d’Armor', () => {
  /*
    L'export GeoJSON du portail du Département (WGS84, LO 2.0), le 22/12 :
    572 itinéraires inscrits, 1 127 lignes. L'emprise dit qu'aucun point n'a
    été lu de travers.
  */
  const brut = JSON.parse(jeuCotesDArmor) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('cotes-d-armor')
    expect(jeu, 'la zone Côtes-d’Armor ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 1 127 des 572 itinéraires', () => {
    expect(lire().features).toHaveLength(1127)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département des Côtes-d'Armor.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué du Finistère', () => {
  /*
    La couche WFS de GeoBretagne en Lambert-93 (LO 2.0), le 25/12 : 430
    tronçons, 553 lignes, reprojetées. L'emprise dit qu'aucun point n'a été lu
    de travers — une reprojection oubliée les mettrait à des millions de degrés.
  */
  const brut = JSON.parse(jeuFinistere) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('finistere')
    expect(jeu, 'la zone Finistère ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 553 des 430 tronçons', () => {
    expect(lire().features).toHaveLength(553)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient, avec la mention demandée', () => {
    expect(brut.source).toMatch(
      /Source : Conseil départemental du Finistère - 02\/02\/2024.*Licence Ouverte 2\.0/,
    )
  })
})

describe('le jeu embarqué de Loire-Atlantique', () => {
  /* Export GeoJSON du portail (LO 2.0), le 27/12 : 394 fiches, 447 lignes. */
  const brut = JSON.parse(jeuLoireAtlantique) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('loire-atlantique')
    expect(jeu, 'la zone Loire-Atlantique ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 447 des 394 fiches', () => {
    expect(lire().features).toHaveLength(447)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce(
      (total, f) => total + f.geometry.coordinates.length,
      0,
    )
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toMatch(/Département de Loire-Atlantique.*Licence Ouverte 2\.0/)
  })
})

describe('le jeu embarqué de la zone charente', () => {
  const brut = JSON.parse(jeuCharente) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('charente')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 476 livrées', () => {
    expect(lire().features).toHaveLength(476)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Département de la Charente - 22/12/2026 — boucles de randonnée, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué de la zone herault', () => {
  const brut = JSON.parse(jeuHerault) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('herault')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 669 livrées', () => {
    expect(lire().features).toHaveLength(669)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Département de l'Hérault (Hérault Data) - 02/12/2026 — circuits PDIPR, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué de la zone indre-et-loire', () => {
  const brut = JSON.parse(jeuIndreEtLoire) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('indre-et-loire')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 20978 livrées', () => {
    expect(lire().features).toHaveLength(20978)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Département d'Indre-et-Loire - 04/05/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué de la zone maine-et-loire', () => {
  const brut = JSON.parse(jeuMaineEtLoire) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('maine-et-loire')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 9311 livrées', () => {
    expect(lire().features).toHaveLength(9311)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Département de Maine-et-Loire - 08/06/2023 — tronçons inscrits au PDIPR, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué du Pas-de-Calais', () => {
  /*
    Le shapefile Lambert-93 de la copie Madada (LO 1.0), le 26/12 : 7 144
    lignes, dont 984 non embarquées parce que le Département les signale (#960).
  */
  const brut = JSON.parse(jeuPasDeCalais) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => parseReseauPdipr(brut, jeuPdiprPour('pas-de-calais')!.emprise)

  it('se lit en lignes : les 6 160 du fichier, sans en écarter', () => {
    expect(lire().features).toHaveLength(6160)
    expect(
      brut.features.reduce((total, f) => total + f.geometry.coordinates.length, 0),
    ).toBe(6160)
  })

  it('dit d’où il vient', () => {
    expect(brut.source).toMatch(/Département du Pas-de-Calais.*Licence Ouverte 1\.0/)
  })
})

describe('le jeu embarqué de la zone pyrenees-atlantiques', () => {
  const brut = JSON.parse(jeuPyreneesAtlantiques) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('pyrenees-atlantiques')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 1544 livrées', () => {
    expect(lire().features).toHaveLength(1544)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Département des Pyrénées-Atlantiques - 21/08/2020 — chemins inscrits au PDIPR, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué de la zone loir-et-cher', () => {
  const brut = JSON.parse(jeuLoirEtCher) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('loir-et-cher')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 11066 livrées', () => {
    expect(lire().features).toHaveLength(11066)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe("Conseil départemental du Loir-et-Cher - 10/02/2023 — chemins du PDIPR, Licence Ouverte 2.0")
  })
})

describe('le jeu embarqué de la zone saone-et-loire', () => {
  const brut = JSON.parse(jeuSaoneEtLoire) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('saone-et-loire')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 247 livrées', () => {
    expect(lire().features).toHaveLength(247)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe('Département de Saône-et-Loire - 06/01/2026 — circuits « Balades vertes », Licence Ouverte 2.0')
  })
})

describe('le jeu embarqué de la zone drome', () => {
  const brut = JSON.parse(jeuDrome) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('drome')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 3734 livrées', () => {
    expect(lire().features).toHaveLength(3734)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe('Département de la Drôme - 10/12/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0')
  })
})

describe('le jeu embarqué de la zone calvados', () => {
  const brut = JSON.parse(jeuCalvados) as {
    source?: string
    features: { geometry: { coordinates: unknown[] } }[]
  }
  const lire = () => {
    const jeu = jeuPdiprPour('calvados')
    expect(jeu, 'la zone ne désigne plus de jeu PDIPR').not.toBeNull()
    return parseReseauPdipr(brut, jeu!.emprise)
  }

  it('se lit en lignes : les 40381 livrées', () => {
    expect(lire().features).toHaveLength(40381)
  })

  it('n’embarque aucune ligne que la lecture écarterait', () => {
    const lignesLivrees = brut.features.reduce((t, f) => t + f.geometry.coordinates.length, 0)
    expect(lire().features).toHaveLength(lignesLivrees)
  })

  it('dit d’où il vient et sa licence', () => {
    expect(brut.source).toBe('Département du Calvados - 30/12/2026 — chemins inscrits au PDIPR, Licence Ouverte 2.0')
  })
})
