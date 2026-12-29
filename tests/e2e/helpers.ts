import { expect, type Locator, type Page, type Route } from '@playwright/test'
import pilatFixture from '../fixtures/overpass/pilat.json' with { type: 'json' }
import poiFixture from '../fixtures/overpass/poi.json' with { type: 'json' }

/** Sous-ensemble de l'API MapLibre exposée aux tests via window.__sentiersMap. */
export interface MapLike {
  project: (lngLat: [number, number]) => { x: number; y: number }
  getZoom: () => number
  getCenter: () => { lng: number; lat: number }
  getPitch: () => number
  isMoving: () => boolean
  getCanvas: () => HTMLCanvasElement
  jumpTo: (options: { center: [number, number] }) => void
}

/** Vrai si la carte a pu s'initialiser (WebGL disponible dans ce navigateur). */
export async function hasMap(page: Page): Promise<boolean> {
  return page
    .waitForFunction(() => '__sentiersMap' in window, undefined, {
      timeout: 10_000,
    })
    .then(
      () => true,
      () => false,
    )
}

/**
 * Attend que la carte soit prête à bouger.
 *
 * `__sentiersMap` existe dès la construction, bien avant que MapLibre émette
 * `load` — et c'est cet événement qui autorise les cadrages (voir `ready`
 * dans MapView). Sous charge, avec toutes les tuiles avortées par les
 * doublures, l'écart entre les deux se compte en secondes : un test qui
 * attend un mouvement de caméra sans attendre cela mesure une carte qui
 * n'écoute encore personne (issue #111).
 */
export async function waitForMapReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (
        window as unknown as { __sentiersMap?: { loaded: () => boolean } }
      ).__sentiersMap?.loaded() === true,
    undefined,
    { timeout: 30_000 },
  )
}

/**
 * Retient les réponses à `motif` jusqu'à ce qu'on les relâche.
 *
 * Le relâchement porte un drapeau, et pas seulement une fonction. Poser
 * `ouvrir` depuis le gestionnaire de route puis l'appeler avec `?.()`
 * suppose que Playwright a déjà intercepté la requête — or l'état
 * « chargement » que le test attend naît quand l'application **lance** la
 * requête. Si le gestionnaire n'a pas encore tourné, l'appel ne fait rien
 * en silence, et la réponse reste bloquée à jamais. Le défaut a été corrigé
 * dans un test de `loading.spec.ts` le 23/08, pas dans ses deux voisins :
 * l'un d'eux est tombé le 20/10 (CLAUDE.md §4 et §6ter).
 */
export async function retenirLaReponse(
  page: Page,
  motif: string,
  repondre: (route: Route) => Promise<void>,
): Promise<() => void> {
  const etat: { relache: boolean; ouvrir: (() => void) | null } = {
    relache: false,
    ouvrir: null,
  }
  await page.route(motif, async (route) => {
    if (!etat.relache) {
      await new Promise<void>((resolve) => {
        etat.ouvrir = resolve
      })
    }
    await repondre(route)
  })
  return () => {
    etat.relache = true
    etat.ouvrir?.()
  }
}

/**
 * Clique un point géographique sur la carte (coordonnées carte → écran).
 *
 * Un point projeté peut tomber sous une commande — le crédit, le zoom, une
 * feuille : le clic part alors dans le bouton, pas dans le tracé. Tant que la
 * caméra s'arrêtait au zoom 9 (#572), le point visé tombait dans la carte par
 * hasard ; cadrée jusqu'au bout, la zone le pose sous le crédit. On demande
 * donc ce qui est **peint** au point (CLAUDE.md §1bis) et, si ce n'est pas
 * la carte, on la recentre dessus — ce que ferait quelqu'un qui fait glisser
 * la carte avant de toucher le tracé.
 */
export async function clickOnMap(
  page: Page,
  lon: number,
  lat: number,
): Promise<void> {
  // Les couches ne répondent aux clics qu'une fois la carte chargée.
  await waitForMapReady(page)
  // La caméra peut encore finir un fitBounds animé : attendre l'arrêt avant
  // de projeter, sinon le point calculé dérive de la ligne (tolérance de
  // clic quasi nulle sur une géométrie « line » de 2 px).
  const immobile = () =>
    page.waitForFunction(
      () =>
        !(
          window as unknown as { __sentiersMap?: MapLike }
        ).__sentiersMap?.isMoving(),
    )
  const projeter = () =>
    page.evaluate(
      ([lonArg, latArg]) => {
        const map = (window as unknown as { __sentiersMap?: MapLike })
          .__sentiersMap
        if (!map) return null
        const p = map.project([lonArg, latArg])
        const cadre = map.getCanvas().getBoundingClientRect()
        const x = cadre.x + p.x
        const y = cadre.y + p.y
        const peint = document.elementFromPoint(x, y) === map.getCanvas()
        return { x, y, peint }
      },
      [lon, lat] as const,
    )
  await immobile()
  let point = await projeter()
  if (!point) throw new Error('Carte non initialisée (WebGL indisponible ?)')
  if (!point.peint) {
    await page.evaluate(
      ([lonArg, latArg]) => {
        const map = (window as unknown as { __sentiersMap?: MapLike })
          .__sentiersMap
        map?.jumpTo({ center: [lonArg, latArg] })
      },
      [lon, lat] as const,
    )
    await immobile()
    point = await projeter()
    if (!point?.peint) {
      throw new Error(
        `${String(lon)}, ${String(lat)} reste sous une commande, même au centre de la carte`,
      )
    }
  }
  await page.mouse.click(point.x, point.y)
}

/**
 * Ouvre la fiche détail en cliquant un tracé sur la carte.
 *
 * Le clic vise une géométrie de 2 px de large sur un canvas : entre le
 * moment où la caméra s'immobilise et celui où la couche est effectivement
 * rendue, il peut tomber dans le vide — c'était la cause de tests instables
 * (deux navigateurs se partagent le GPU de la machine). On réessaie donc
 * jusqu'à ce que la fiche s'ouvre, au lieu de parier sur un seul clic.
 */
export async function openDetailFromMap(
  page: Page,
  lon: number,
  lat: number,
): Promise<void> {
  await expect(async () => {
    await clickOnMap(page, lon, lat)
    await expect(page.getByTestId('itinerary-detail')).toBeVisible({
      timeout: 2_000,
    })
  }).toPass({ timeout: 25_000, intervals: [300, 700, 1_500, 3_000] })
}

export const MIRROR_1 = 'https://overpass-api.de/api/interpreter'
export const MIRROR_2 = 'https://overpass.kumi.systems/api/interpreter'

/** PNG transparent 1×1, pour servir des tuiles valides sans réseau. */
export const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

/** Coupe les serveurs de tuiles : les tests ne touchent jamais le réseau réel. */
export async function mockTiles(page: Page): Promise<void> {
  await page.route('https://data.geopf.fr/**', (route) => route.abort())
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  )
}

/** Sert des tuiles factices valides (pas d'erreur, pas de repli déclenché). */
export async function mockTilesOk(page: Page): Promise<void> {
  const serve = (route: Parameters<Parameters<Page['route']>[1]>[0]) =>
    route.fulfill({ contentType: 'image/png', body: TINY_PNG })
  await page.route('https://data.geopf.fr/**', serve)
  await page.route('https://tile.openstreetmap.org/**', serve)
}

export interface OverpassMock {
  count: () => number
  /** Remplace la réponse servie aux prochains appels. */
  setFixture: (fixture: unknown) => void
  /** Dernière requête Overpass QL reçue, décodée (hors requête de POI). */
  lastQuery: () => string
}

/**
 * Overpass mocké : répond avec la fixture enregistrée et retourne un compteur
 * d'appels (pour vérifier que le cache évite les requêtes).
 */
export async function mockOverpass(page: Page): Promise<OverpassMock> {
  // Les boucles locales embarquées (public/data) fausseraient les comptages
  // d'itinéraires des tests : servies vides par défaut. Un test qui veut les
  // exercer ré-enregistre sa propre route par-dessus (la plus récente gagne).
  await page.route('**/data/boucles-metropole-lyon.json', (route) =>
    route.fulfill({ json: { type: 'FeatureCollection', features: [] } }),
  )
  let calls = 0
  let current: unknown = pilatFixture
  let derniere = ''
  await page.route('**/api/interpreter', (route) => {
    calls += 1
    // La requête de points d'intérêt (core/poi.ts) cible les mêmes miroirs
    // Overpass que celle des itinéraires : on la distingue par son contenu.
    const body = route.request().postData() ?? ''
    if (body.includes('drinking_water')) {
      void route.fulfill({ json: poiFixture })
      return
    }
    // Le corps est un formulaire encodé (`data=…`) : on rend la requête QL
    // telle qu'Overpass la lit, sinon l'assertion porte sur des %5B.
    derniere = new URLSearchParams(body).get('data') ?? body
    void route.fulfill({ json: current })
  })
  return {
    count: () => calls,
    setFixture: (fixture) => {
      current = fixture
    },
    lastQuery: () => derniere,
  }
}

/**
 * Le temps qu'on laisse à un appel Overpass de plus pour se montrer.
 *
 * **Une borne, pas un budget.** L'interception de Playwright est en
 * processus : entre l'émission d'une requête et l'incrément du compteur, il
 * s'écoule des microsecondes. Ce demi-second est là pour la charge de la
 * suite complète, où tout s'étire — c'est la famille du §6ter.
 *
 * Ce qu'il ne prouve pas, et qu'il ne faut pas lui faire dire : qu'aucun
 * appel n'arrivera *jamais*. Un appel émis dix secondes plus tard passerait
 * au travers. Aucune fenêtre finie ne prouve une négative ; celle-ci écarte
 * les cas réels — un cache qui rate, une zone rechargée dans la foulée.
 */
const REPOS_AVANT_DE_CONCLURE_MS = 500

/**
 * Compter les appels Overpass **en convergeant**, au lieu de photographier
 * le compteur (issue #336).
 *
 * `mockOverpass` incrémente dans le gestionnaire de route, c'est-à-dire
 * quand Playwright intercepte. Lire `overpass.count()` juste après un geste
 * ne dit donc rien : la requête peut être partie sans être encore comptée.
 * Et le sens de l'erreur décide de ce que ça coûte —
 *
 * - lu trop tôt, un `toBeGreaterThan` **échoue à tort** : c'est le défaut qui
 *   est tombé dans `lieu.spec.ts`, le moins grave des deux puisqu'il se voit ;
 * - lu trop tôt, un `toBe(1)` **passe à tort** : un test vert qui ne garde
 *   rien, ce que le §1 appelle un test qui ne peut pas échouer.
 *
 * Cette fonction fait les deux moitiés : elle **attend** d'atteindre le
 * compte (ce qui retire le premier défaut), puis **tient** pendant une
 * fenêtre bornée en vérifiant qu'il ne le dépasse pas (ce qui retire le
 * second). Quatre comptages disaient la même règle à la main ; §4ter.
 */
export async function appelsOverpassStabilisesA(
  overpass: OverpassMock,
  attendu: number,
): Promise<void> {
  await expect
    .poll(() => overpass.count(), { timeout: 15_000 })
    .toBe(attendu)
  await new Promise((resoudre) =>
    setTimeout(resoudre, REPOS_AVANT_DE_CONCLURE_MS),
  )
  expect(
    overpass.count(),
    `un appel Overpass de plus est arrivé après coup (attendu ${String(attendu)})`,
  ).toBe(attendu)
}

/**
 * Mocke l'API Adresse de la BAN (recherche par nom de lieu, issue #131).
 *
 * La réponse suit le format documenté : un GeoJSON de points, `label` et
 * `context` dans les propriétés. Le service n'est pas joignable depuis
 * l'environnement de test — comme aucun service externe — donc ce mock ne
 * prouve pas le contrat, seulement le comportement de l'application face à
 * une réponse de cette forme.
 */
export async function mockGeocode(
  page: Page,
  options: { vide?: boolean; erreur?: number } = {},
): Promise<void> {
  await page.route('https://api-adresse.data.gouv.fr/search/**', (route) => {
    if (options.erreur) {
      void route.fulfill({ status: options.erreur, body: 'nope' })
      return
    }
    void route.fulfill({
      json: {
        type: 'FeatureCollection',
        features: options.vide
          ? []
          : [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [4.502, 45.4] },
                properties: {
                  label: 'Saint-Étienne',
                  context: '42, Loire, Auvergne-Rhône-Alpes',
                  type: 'municipality',
                },
              },
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [5.4, 45.2] },
                properties: {
                  label: 'Saint-Étienne-de-Saint-Geoirs',
                  context: '38, Isère, Auvergne-Rhône-Alpes',
                  type: 'municipality',
                },
              },
            ],
      },
    })
  })
}

/**
 * Mocke le service altimétrique IGN (data.geopf.fr/altimetrie) avec un profil
 * synthétique croissant. À enregistrer APRÈS mockTiles/mockExternalNetwork :
 * Playwright priorise la route la plus récemment enregistrée.
 */
export async function mockElevation(page: Page): Promise<void> {
  await page.route('https://data.geopf.fr/altimetrie/**', (route) => {
    const url = new URL(route.request().url())
    const lon = (url.searchParams.get('lon') ?? '').split('|')
    const elevations = lon.map((_, i) => ({ z: 800 + i * 3 }))
    void route.fulfill({ json: { elevations } })
  })
}

/**
 * Le service répond, mais hors de sa couverture — le cas mesuré le 11/09
 * pour la Nouvelle-Calédonie (#505) : `-99999` sur chaque point, la valeur
 * documentée par l'IGN pour « pas de donnée ici », et non une panne réseau.
 * `mockElevation` ne peut pas servir à ça : il renvoie toujours des mètres
 * exploitables.
 */
export async function mockElevationHorsCouverture(page: Page): Promise<void> {
  await page.route('https://data.geopf.fr/altimetrie/**', (route) => {
    const url = new URL(route.request().url())
    const lon = (url.searchParams.get('lon') ?? '').split('|')
    const elevations = lon.map(() => ({ z: -99999 }))
    void route.fulfill({ json: { elevations } })
  })
}

/**
 * Le Pilat, avec un chemin marqué fermé (#1102) : le 300, propre au Sentier
 * des Crêtes et son plus long tronçon. Deux fois, comme la requête le rend :
 * les tags, puis la date.
 */
export function pilatFerme(): unknown {
  const data = pilatFixture as unknown as { elements: { type: string; id: number }[] }
  const ferme = { type: 'way', id: 300, tags: { highway: 'track', access: 'no' } }
  return {
    ...data,
    elements: [
      ...data.elements.filter((e) => e.type !== 'way' || e.id !== 300),
      ferme,
      { ...ferme, timestamp: '2025-11-12T09:30:00Z' },
    ],
  }
}

/** Fixture réduite : seule la relation GR 7 reste (pour tester l'actualisation). */
export function pilatGrOnly(): unknown {
  const data = pilatFixture as { elements: { id: number }[] }
  return { ...data, elements: data.elements.filter((e) => e.id === 1001) }
}

/**
 * La fixture du Pilat, avec trois GR au lieu d'un.
 *
 * Depuis #594 (volet 2), l'unique GR d'une zone n'est plus replié : le
 * Pilat de la fixture, qui n'en a qu'un, ne montre donc plus le repli. Les
 * tests du repli lui-même ont besoin d'une zone où les GR sont nombreux —
 * deux copies du GR 7 sous d'autres références, sur les mêmes chemins.
 */
export function pilatTroisGr(): unknown {
  const data = pilatFixture as unknown as {
    elements: { id: number; tags?: Record<string, string> }[]
  }
  const gr7 = data.elements.find((e) => e.id === 1001)
  if (gr7?.tags === undefined) throw new Error('le GR 7 de la fixture a disparu')
  const copies = [
    { id: 1101, ref: 'GR 9' },
    { id: 1102, ref: 'GR 65' },
  ].map(({ id, ref }) => ({ ...gr7, id, tags: { ...gr7.tags, ref, name: ref } }))
  return { ...data, elements: [...data.elements, ...copies] }
}

/**
 * Un long parcours en tronçons, comme OSM les range (#912) : numéro sur la
 * mère seulement, étapes dans le désordre, une variante qui double la
 * deuxième étape, et une étape partagée avec un second parcours.
 *
 * La première étape est exactement la trace de `buildGpx`.
 */
export function grEnTroncons(): unknown {
  const PAS = 0.03
  const etape = (id: number, tags: Record<string, string>, rang: number, lat = 45.4) => ({
    type: 'relation',
    id,
    tags: { type: 'route', route: 'hiking', network: 'nwn', ...tags },
    members: [
      {
        type: 'way',
        ref: id * 10,
        role: '',
        geometry: Array.from({ length: 41 }, (_, k) => ({ lat, lon: 4.5 + (rang + k / 40) * PAS })),
      },
    ],
  })
  const mere = (id: number, ref: string, name: string, filles: number[]) => ({
    type: 'relation',
    id,
    tags: { type: 'superroute', route: 'hiking', network: 'nwn', ref, name },
    members: filles.map((f) => ({ type: 'relation', ref: f, role: '' })),
  })
  return {
    elements: [
      etape(9502, { from: 'Bessat', to: 'Colombier' }, 1),
      etape(9503, { from: 'Colombier', to: 'Pélussin' }, 2),
      etape(9501, { from: 'Rochetaillée', to: 'Bessat' }, 0),
      etape(
        9504,
        { from: 'Bessat', to: 'Colombier', name: 'Le Grand Tour, Bessat - Colombier, variante haute' },
        1,
        45.42,
      ),
      etape(9505, { from: 'Pélussin', to: 'Rochetaillée' }, 0, 45.35),
      mere(9500, 'GR 900', 'Le Grand Tour', [9502, 9503, 9501, 9504]),
      mere(9700, 'GR 901', 'Le Petit Tour', [9501, 9505]),
      {
        type: 'relation',
        id: 9600,
        tags: { type: 'route', route: 'hiking', network: 'lwn', name: 'Boucle du lac' },
        members: [
          { type: 'way', ref: 96000, role: '', geometry: [{ lat: 45.3, lon: 4.4 }, { lat: 45.31, lon: 4.41 }] },
        ],
      },
    ],
  }
}

/**
 * La fixture du Pilat, son GR 7 requalifié en itinéraire international.
 *
 * Passage par `unknown` : la fixture est typée par son propre littéral JSON,
 * dont chaque tag optionnel vaut `undefined` plutôt que d'être absent.
 * TypeScript refuse la conversion directe vers `Record<string, string>`, et
 * il a raison — c'est bien une réinterprétation, pas un sous-typage.
 */
export function pilatInternational(): unknown {
  const data = pilatFixture as unknown as {
    elements: { id: number; tags?: Record<string, string> }[]
  }
  return {
    ...data,
    elements: data.elements.map((element) =>
      element.id === 1001 && element.tags
        ? { ...element, tags: { ...element.tags, network: 'iwn', name: 'Via Lugdunum' } }
        : element,
    ),
  }
}

/**
 * La même, avec trois itinéraires internationaux au lieu d'un : la Via
 * Lugdunum et deux copies, chacune sous sa propre référence — la Via garde
 * le `ref` du GR 7 d'origine, et trois relations de même `ref` ne font qu'un
 * itinéraire. Depuis #594 (volet 2), un international unique n'est plus
 * replié.
 */
export function pilatTroisInternationaux(): unknown {
  const data = pilatInternational() as {
    elements: { id: number; tags?: Record<string, string> }[]
  }
  const via = data.elements.find((e) => e.id === 1001)
  if (via?.tags === undefined) throw new Error('la Via de la fixture a disparu')
  const copies = [1201, 1202].map((id) => ({
    ...via,
    id,
    tags: { ...via.tags, name: `Via ${String(id)}`, ref: `E${String(id)}` },
  }))
  return { ...data, elements: [...data.elements, ...copies] }
}

/**
 * La même, plus un itinéraire dont le réseau n'est pas déclarable.
 *
 * Le Tour du Pilat (1003) n'a pas de `network` : c'est son `ref`, « GRP Tour
 * du Pilat », qui le range en GRP. Privé des deux, il ressort `INCONNU`.
 *
 * Ces deux réseaux-là sont ceux qu'aucune fixture ne produisait, et c'est
 * exactement pourquoi #422 a tenu : `INTERNATIONAL` et `INCONNU` n'avaient de
 * classe nulle part dans « Prochaine sortie » ni dans « Objectifs », et aucun
 * test ne pouvait le voir puisqu'aucun test ne les faisait apparaître.
 */
export function pilatInternationalEtInconnu(): unknown {
  const data = pilatInternational() as {
    elements: { id: number; tags?: Record<string, string> }[]
  }
  return {
    ...data,
    elements: data.elements.map((element) => {
      if (element.id !== 1003 || element.tags === undefined) return element
      const reste = { ...element.tags }
      delete reste['ref']
      delete reste['network']
      return { ...element, tags: reste }
    }),
  }
}

export async function mockExternalNetwork(page: Page): Promise<OverpassMock> {
  await mockTiles(page)
  return mockOverpass(page)
}

/**
 * GPX synthétique : une ligne à latitude constante, décalée de `offsetNorthMeters`
 * au nord du tracé GR de la fixture Overpass (lat 45.4, lon 4.50 → 4.53).
 */
export function buildGpx(
  offsetNorthMeters: number,
  isoDate = '2024-06-15T08:30:00Z',
): string {
  const lat = 45.4 + offsetNorthMeters / 111_195
  const points: string[] = []
  for (let lon = 4.5; lon <= 4.5301; lon += 0.0002) {
    points.push(
      `<trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(4)}"></trkpt>`,
    )
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="e2e" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><time>${isoDate}</time></metadata>
  <trk><trkseg>${points.join('\n')}</trkseg></trk>
</gpx>`
}

/** Les quatre onglets de la navigation compacte (issue #171). */
export const ONGLETS = ['carte', 'sorties', 'progression', 'reglages'] as const
export type CleOnglet = (typeof ONGLETS)[number]

/**
 * Se place sur un onglet — et ne fait rien si la barre n'existe pas.
 *
 * Le silence est délibéré. La barre existe à toutes les largeurs depuis le
 * 23/08 (`App.tsx`) ; seul son *effet de filtrage* dépend de la largeur — sur
 * grand écran, cliquer l'amène à sa première section sans rien cacher des
 * autres. L'ancienne disposition en accordéons reste servie par
 * `?maquette=accordeons`, où la barre n'existe pas du tout : un test qui
 * aurait à savoir dans laquelle il tourne pour appeler cette fonction n'aurait
 * rien gagné. Ici le même test passe dans les trois cas, et n'exprime que ce
 * qui l'intéresse — « je veux voir les sorties », pas « je clique sur le
 * deuxième bouton ».
 *
 * Cette phrase disait auparavant « la barre n'apparaît qu'en dessous du
 * point de rupture » — vrai avant le 23/08, faux depuis, et personne ne
 * l'avait relevé jusqu'à l'audit du 17/10 (`docs/AUDIT_APPLICATIF_17_10.md`) :
 * un commentaire resté vrai en apparence mais faux en substance n'alerte
 * personne (CLAUDE.md §4bis).
 */
export async function ouvrirOnglet(page: Page, cle: CleOnglet): Promise<void> {
  const onglet = page.getByTestId(`onglet-${cle}`)
  if ((await onglet.count()) === 0) return
  await onglet.click()
}

/**
 * Exécute un contrôle sur chacun des quatre onglets, l'un après l'autre.
 *
 * Les audits de gabarit — cibles tactiles, tailles de texte — regardaient
 * une page où tout était empilé. Avec les onglets, ils ne voyaient plus
 * qu'un quart de l'application : les parcourir tous rend la couverture
 * qu'ils avaient, et l'étend à la navigation elle-même.
 *
 * En disposition accordéons, la boucle tourne une fois sur une page qui
 * contient déjà tout, et le résultat est le même qu'avant.
 */
export async function surChaqueOnglet(
  page: Page,
  controle: (cle: CleOnglet | 'tout') => Promise<void>,
): Promise<void> {
  const barre = page.getByTestId('barre-onglets')
  if ((await barre.count()) === 0) {
    await controle('tout')
    return
  }
  for (const cle of ONGLETS) {
    await ouvrirOnglet(page, cle)
    await controle(cle)
  }
}

/**
 * Vrai si l'élément est **réellement à l'écran**, et pas seulement présent.
 *
 * `toBeVisible` de Playwright ne suffit pas : un élément écrêté par un
 * ancêtre en `overflow: hidden` — le cas exact de la feuille glissante
 * repliée — garde un rectangle non vide et passe le test. Éprouvé : la
 * mutation qui remettait le défaut d'AUDIT_UX U3 laissait quatre tests
 * verts sur quatre.
 *
 * On demande donc au navigateur ce qu'il **peint** au centre de l'élément,
 * comme l'audit l'a fait pour prouver que le bouton du guide passait sous la
 * feuille. C'est la seule question dont la réponse ne se laisse pas
 * arranger.
 *
 * À appeler par `expect.poll` et non une fois : la feuille a une transition
 * de 0,2 s sur sa hauteur, et une mesure prise pendant l'animation ne dit
 * rien de l'état final.
 */
export async function estAlEcran(page: Page, testId: string): Promise<boolean> {
  const cible = page.getByTestId(testId)
  if ((await cible.count()) === 0) return false
  return cible.evaluate((element) => {
    const r = element.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return false
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) {
      return false
    }
    const peint = document.elementFromPoint(x, y)
    return peint !== null && (element === peint || element.contains(peint))
  })
}

/** Ce qu'une balise de réseau peint vraiment, à l'écran (#1095). */
export interface BalisePeinteALEcran {
  reseau: string
  /** Les couleurs des aplats du dessin, liseré compris. */
  aplats: string[]
  /** La largeur du dessin, en pixels. */
  largeur: number
  /** La couleur du nom écrit à côté, et le mot. */
  encre: string
  nom: string
  /** Le fond effectif de ce qu'il y a derrière, composé jusqu'à l'opaque. */
  derriere: string
}

/**
 * Les balises de réseau peintes dans un panneau, avec ce qu'il y a dessous.
 *
 * Une étiquette sans classe de réseau n'avait pas de fond du tout, et son
 * texte blanc ne se voyait pas : c'est le défaut #422, resté deux mois dans
 * « Prochaine sortie » et « Objectifs ». On ne demande donc pas « est-elle
 * visible ? » — `toBeVisible` répondrait oui, elle a un rectangle (§1bis) —
 * mais **quelles couleurs sont peintes ici, et laquelle est dessous**.
 */
export async function balisesPeintes(
  page: Page,
  testId: string,
): Promise<BalisePeinteALEcran[]> {
  return page.getByTestId(testId).evaluate((panneau) => {
    /* Le fond d'un élément peut être transparent : c'est alors celui de son
       ancêtre qu'on voit. On remonte donc jusqu'au premier opaque, comme le
       navigateur le fait en peignant. */
    function fondEffectif(depart: Element | null): string {
      let courant = depart
      while (courant !== null) {
        const fond = getComputedStyle(courant).backgroundColor
        const alpha = /rgba?\(([^)]+)\)/.exec(fond)?.[1]?.split(',')[3]
        if (fond !== 'transparent' && (alpha === undefined || Number(alpha) > 0)) {
          return fond
        }
        courant = courant.parentElement
      }
      return 'rgb(255, 255, 255)'
    }

    return [...panneau.querySelectorAll('[data-reseau]')].map((balise) => ({
      reseau: balise.getAttribute('data-reseau') ?? '?',
      aplats: [...balise.querySelectorAll('svg *')].map((e) => getComputedStyle(e).fill),
      largeur: balise.querySelector('svg')?.getBoundingClientRect().width ?? 0,
      encre: getComputedStyle(balise).color,
      nom: balise.textContent.trim(),
      derriere: fondEffectif(balise),
    }))
  })
}

/**
 * Ferme le guide de premier lancement, comme le fait une personne.
 *
 * Depuis AUDIT_UX U1, le guide reçoit toute la hauteur au premier
 * lancement : la feuille reste repliée derrière lui et s'ouvre à mi-hauteur
 * dès qu'il est fermé. Un test qui vise le panneau doit donc faire ce geste
 * d'abord — c'est celui qu'on fait devant l'écran.
 *
 * Sans effet quand le guide n'est pas là (données déjà chargées, guide déjà
 * fermé), pour qu'un même parcours de test serve dans les deux cas.
 */
export async function fermerLeGuide(page: Page): Promise<void> {
  const guide = page.getByTestId('onboarding')
  const fermer = page.getByTestId('onboarding-fermer')

  /*
    Il n'y a **plus** de sortie anticipée sur « le guide n'est pas là ».

    Elle en était une, et c'était la supposition d'ordre que le reste de cette
    fonction existe pour refuser : le guide est rendu avant qu'IndexedDB ait
    répondu, donc « absent au moment de l'appel » ne veut pas dire « absent ».
    Il pouvait apparaître juste après le retour, et bloquer tout ce qui suit.

    Sans elle, le cas « pas de guide » ne coûte rien : la boucle rend 0 au
    premier tour et l'assertion passe aussitôt.
  */

  /*
    Le guide peut s'en aller tout seul : au rechargement d'une page où il
    avait déjà été fermé, il est rendu **avant** qu'IndexedDB ait rendu le
    réglage, et il s'efface dès que celui-ci arrive.

    La version précédente vérifiait qu'il était encore là, puis cliquait.
    Entre ces deux `await`, il peut partir — et le clic attend alors
    indéfiniment un bouton détaché. Mesuré : un échec sur la suite complète
    du 23/08 au soir, jamais reproduit isolément, parce que la fenêtre ne
    s'ouvre que quand la base met du temps.

    Il n'y a pas d'ordre sûr entre ces deux vérifications ; il faut donc
    cesser d'en chercher un. On boucle sur **l'état final voulu** — le guide
    n'est plus là — en tentant le clic à chaque tour. Le `catch` n'avale pas
    une assertion : il avale une tentative, dans une boucle dont la
    convergence est, elle, assertée.
  */
  /*
    Le budget est explicite, et il ne vient pas de nulle part.

    Il valait le défaut implicite de Playwright — cinq secondes — quand tout
    le reste de cette suite s'accorde quinze ou vingt-cinq. Mesuré au repos,
    le guide part en **609 ms** : cinq secondes en sont huit fois plus. Et
    elles n'ont pas suffi le 24/08, sur trois tests de `mobile.spec.ts`, dans
    une exécution complète 53 % plus lente que d'habitude — jamais isolément,
    jamais sous une charge processeur reproduite exprès.

    « Une porte qui rougit sur la lenteur d'une machine ne mesure plus le
    code » : c'est déjà écrit dans `playwright.config.ts`, pour le même motif.

    **La cause de ces trois échecs n'est pas établie**, et l'élargir ne
    l'établit pas. C'est pourquoi le message dit maintenant ce qui recouvre le
    bouton : la prochaine fois, l'échec nommera son coupable au lieu de
    rendre un délai dépassé.
  */
  let obstacle = 'rien de relevé'
  try {
    await expect
      .poll(
        async () => {
          if ((await guide.count()) === 0) return 0
          obstacle = await quiRecouvre(page, 'onboarding-fermer')
          await fermer.click({ timeout: 1_000 }).catch(() => undefined)
          return guide.count()
        },
        { timeout: 15_000 },
      )
      .toBe(0)
  } catch (erreur) {
    /*
      Le message est construit **ici**, et pas dans l'option `message` du
      `poll` : celle-ci est une chaîne évaluée une fois, à la construction,
      donc avant le premier tour. Elle rendait invariablement la valeur
      initiale — « rien » — c'est-à-dire un message qui ne nommait jamais
      personne. Vérifié en injectant un calque : il disait « rien » alors que
      le calque était là.

      Un diagnostic qui se trompe est pire qu'un délai dépassé : il envoie
      chercher ailleurs.
    */
    throw new Error(
      `le guide ne part pas. Au centre de son bouton de fermeture, c'est ${obstacle} qui est peint.`,
      { cause: erreur },
    )
  }
}

/**
 * Ce que le navigateur peint au centre d'un élément — le coupable, quand un
 * clic n'atteint pas sa cible.
 *
 * `elementFromPoint` est la seule question dont la réponse ne se laisse pas
 * arranger (CLAUDE.md §1bis). Rendue sous forme lisible pour un message
 * d'échec : un délai dépassé ne dit rien, « la feuille est par-dessus » dit
 * tout.
 */
async function quiRecouvre(page: Page, testId: string): Promise<string> {
  return page
    .evaluate((id: string) => {
      const cible = document.querySelector(`[data-testid="${id}"]`)
      if (!cible) return 'aucun élément à ce testid'
      const r = cible.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return 'un rectangle vide'
      const dessus = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      if (!dessus) return 'rien (hors du cadre)'
      if (dessus === cible || cible.contains(dessus))
        return 'le bouton lui-même'
      const nom =
        dessus.getAttribute('data-testid') ??
        `${dessus.tagName.toLowerCase()}.${dessus.className.split(' ')[0]}`
      return nom
    }, testId)
    .catch(() => 'indéterminé')
}

/**
 * Une géolocalisation pilotée depuis le test (issue #152).
 *
 * `context.setGeolocation` de Playwright ne suffit pas ici, pour deux
 * raisons mesurées :
 *
 * - **elle ne porte pas d'altitude.** `GeolocationCoordinates.altitude` reste
 *   `null`, donc le dénivelé d'une sortie enregistrée serait toujours vide
 *   et le test ne prouverait rien à son sujet ;
 * - **déplacer la position pendant un suivi actif** a fait rendre
 *   `POSITION_UNAVAILABLE` au navigateur d'intégration continue, ce qui
 *   mettait la sortie en pause au milieu du parcours. Le défaut était dans
 *   l'outil de mesure, pas dans l'application.
 *
 * On installe donc une implémentation qui ne fait que ce qu'on lui dit :
 * chaque appel à `emettre` livre une position à tous les suivis en cours,
 * exactement comme un relevé GPS.
 */
export interface PositionSimulee {
  lon: number
  lat: number
  altitude?: number | null
  precisionMetres?: number
}

export async function installerGeolocalisationPilotee(
  page: Page,
): Promise<void> {
  await page.addInitScript(() => {
    interface Abonne {
      succes: PositionCallback
      echec: PositionErrorCallback | null
    }
    const abonnes = new Map<number, Abonne>()
    let prochainId = 1

    const faux = {
      watchPosition(
        succes: PositionCallback,
        echec?: PositionErrorCallback | null,
      ) {
        const id = prochainId++
        abonnes.set(id, { succes, echec: echec ?? null })
        return id
      },
      clearWatch(id: number) {
        abonnes.delete(id)
      },
      getCurrentPosition() {
        // Ne répond jamais : seul `watchPosition` est piloté ici.
      },
    }
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: faux,
    })
    Object.defineProperty(window, '__sentiersGeo', {
      configurable: true,
      value: {
        emettre(point: {
          lon: number
          lat: number
          altitude: number | null
          precisionMetres: number
          instant: number
        }) {
          const position = {
            coords: {
              longitude: point.lon,
              latitude: point.lat,
              altitude: point.altitude,
              accuracy: point.precisionMetres,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: point.instant,
          } as unknown as GeolocationPosition
          for (const abonne of abonnes.values()) abonne.succes(position)
        },
        echouer(code: number) {
          for (const abonne of abonnes.values()) {
            abonne.echec?.({
              code,
              message: '',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
            })
          }
        },
        suivis: () => abonnes.size,
      },
    })
  })
}

interface GeoPilotee {
  emettre: (point: {
    lon: number
    lat: number
    altitude: number | null
    precisionMetres: number
    instant: number
  }) => void
  echouer: (code: number) => void
  suivis: () => number
}

/** Livre une position à l'application, comme un relevé GPS. */
export async function emettrePosition(
  page: Page,
  point: PositionSimulee,
): Promise<void> {
  await page.evaluate(
    (charge) => {
      ;(
        window as unknown as { __sentiersGeo: GeoPilotee }
      ).__sentiersGeo.emettre(charge)
    },
    {
      lon: point.lon,
      lat: point.lat,
      altitude: point.altitude ?? null,
      precisionMetres: point.precisionMetres ?? 8,
      instant: Date.now(),
    },
  )
}

/** Combien de suivis de position l'application a ouverts. */
export async function suivisDePosition(page: Page): Promise<number> {
  return page.evaluate(() =>
    (window as unknown as { __sentiersGeo: GeoPilotee }).__sentiersGeo.suivis(),
  )
}

/**
 * Combien de points de la sortie en cours sont réellement sur le disque.
 *
 * Un test de reprise doit attendre l'écriture, et pas la deviner : les
 * chiffres à l'écran bougent dès que le point est en mémoire, l'écriture
 * suit dans sa file. Sur un téléphone l'écart est invisible — les positions
 * arrivent toutes les quelques secondes — mais un test qui en émet quatre
 * d'affilée puis recharge dans la foulée peut recharger avant la fin, et il
 * mesure alors la latence d'écriture en croyant mesurer la reprise.
 */
export async function pointsEnBase(page: Page): Promise<number> {
  return compterEnBase(page, 'enregistrementPoints')
}

/**
 * Combien d'enregistrements un magasin d'IndexedDB contient, ou −1 s'il est
 * illisible. Même raison que `pointsEnBase` : une écriture s'attend, elle ne
 * se devine pas — `double-clic.spec.ts` rechargeait avant que la
 * déclaration soit écrite, et échouait deux fois sur trois.
 */
export async function compterEnBase(page: Page, magasin: string): Promise<number> {
  return page.evaluate(
    (magasin) =>
      new Promise<number>((resolve) => {
        const ouverture = indexedDB.open('sentiers')
        ouverture.onerror = () => {
          resolve(-1)
        }
        ouverture.onsuccess = () => {
          const base = ouverture.result
          if (!base.objectStoreNames.contains(magasin)) {
            base.close()
            resolve(-1)
            return
          }
          const compte = base
            .transaction(magasin, 'readonly')
            .objectStore(magasin)
            .count()
          compte.onsuccess = () => {
            base.close()
            resolve(compte.result)
          }
          compte.onerror = () => {
            base.close()
            resolve(-1)
          }
        }
      }),
    magasin,
  )
}

/**
 * Bascule le gros texte comme une personne le fait : par le réglage.
 *
 * Le geste vit ici depuis que deux sondes le font — les règles d'écran et le
 * contraste rendu. Une manœuvre recopiée dans deux fichiers se corrige dans
 * un seul le jour où l'interface bouge (CLAUDE.md §4), et celle-ci a déjà
 * changé une fois : le réglage vit dans un accordéon replié, si bien
 * qu'atteindre la section ne suffisait pas.
 *
 * L'ordre compte, et il n'est pas devinable : sur téléphone, la fiche ouverte
 * recouvre le panneau des réglages. La préférence se pose **avant** d'ouvrir
 * quoi que ce soit.
 */
export async function activerLeGrosTexte(
  page: Page,
  compact: boolean,
): Promise<void> {
  const bascule = page.getByTestId('gros-texte')
  await atteindreLeReglageDAffichage(page, compact, bascule)
  await cocher(bascule)
  // L'attribut est posé sur la racine : l'attendre, plutôt que de supposer
  // que le clic a déjà repeint.
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.dataset['grosTexte']),
    )
    .toBe('oui')
}

/**
 * Passe en mode simple, par le réglage (issue #173).
 *
 * Le mode ne retire rien, il **cache** : la carte, les traces et le tableau
 * de bord restent, tout le reste se replie. C'est donc un état à part entière
 * de la mise en page, et un état qu'aucune sonde n'auscultait.
 */
export async function activerLeModeSimple(
  page: Page,
  compact: boolean,
): Promise<void> {
  const choix = page.getByTestId('mode-simple')
  await atteindreLeReglageDAffichage(page, compact, choix)
  await cocher(choix)
}

/**
 * Amène à l'écran une commande du panneau « Affichage ».
 *
 * Trois obstacles, et aucun ordre sûr entre eux : le réglage vit dans un
 * accordéon replié, il est sous l'onglet « Réglages » que le téléphone
 * filtre, et la feuille peut être fermée. On boucle donc sur l'état final
 * voulu — la commande est visible — en retentant chaque geste à chaque tour
 * (CLAUDE.md §6ter).
 *
 * Nommé plutôt que recopié : deux réglages passent par ici, et le second
 * aurait été la copie de trop (§4).
 */
async function atteindreLeReglageDAffichage(
  page: Page,
  compact: boolean,
  commande: Locator,
): Promise<void> {
  const section = page.getByTestId('mode-affichage')
  await expect
    .poll(
      async () => {
        if (await commande.isVisible().catch(() => false)) return true
        // Le réglage vit dans un accordéon replié : atteindre la section ne
        // suffit pas, il faut l'ouvrir. C'est aussi ce que fait une personne,
        // et le test l'avait oublié.
        if (await section.isVisible().catch(() => false)) {
          await section
            .locator('summary')
            .click()
            .catch(() => undefined)
        }
        if (compact) {
          const onglet = page.getByTestId('onglet-reglages')
          if (await onglet.isVisible().catch(() => false)) {
            await onglet.click().catch(() => undefined)
          }
          const poignee = page.getByTestId('sheet-handle')
          if (await poignee.isVisible().catch(() => false)) {
            await poignee.click().catch(() => undefined)
          }
        }
        return false
      },
      { timeout: 25_000 },
    )
    .toBe(true)
}

/**
 * Rend visibles les réseaux repliés par défaut (issue #322).
 *
 * ## Pourquoi ce geste est **explicite** et non caché dans un `beforeEach`
 *
 * Depuis #322, les grands itinéraires ne sont dessinés ni listés tant que
 * personne ne les demande. Or le GR 7 est le sujet principal de la fixture
 * du Pilat : soixante-quatorze tests s'ouvrent sur lui, sa fiche, son
 * profil, son export.
 *
 * Le glisser dans un réglage global aurait fait passer toute la suite sur un
 * état que **personne ne voit au premier écran** — et le jour où le repli se
 * casserait, aucun de ces tests ne le dirait, puisqu'aucun n'aurait jamais
 * vu le défaut. Un test qui ne peut pas échouer sur ce qu'il traverse ne
 * garde pas ce qu'il traverse (§1).
 *
 * Écrit à la main dans chaque fichier, le geste dit ce qu'il est : « ce test
 * parle d'un GR, il faut donc le demander ». Et
 * `grands-itineraires-replies.spec.ts` reste le seul à mesurer le défaut,
 * parce qu'il est le seul à ne pas appeler cette fonction.
 *
 * À appeler **après** que la zone soit chargée : la ligne d'annonce n'existe
 * pas tant qu'il n'y a rien à masquer.
 *
 * ## Où **ne pas** l'appeler
 *
 * Ce geste **navigue** : il ouvre l'onglet « progression » et peut déplier
 * la feuille. Un test qui asservit la position de la feuille ou l'onglet
 * actif ne doit donc pas l'appeler — il mesurerait l'état que l'appel vient
 * de changer.
 *
 * Deux l'ont montré, l'un après l'autre : « au retour, la feuille laisse la
 * carte visible » (`mobile.spec.ts`) attend une feuille **repliée**, et les
 * règles de clavier mesurent ce que la tabulation atteint **selon** cette
 * position. Aucun des deux ne nomme d'itinéraire ; ils n'avaient donc rien à
 * demander. La règle est écrite ici plutôt que découverte une troisième
 * fois.
 */
export async function afficherTousLesReseaux(page: Page): Promise<void> {
  /*
    L'onglet **d'abord**, et c'est tout le piège.

    Sous le point de rupture, `App.tsx` ne *rend pas* les sections d'un
    onglet inactif — `visible('listeItineraires')` les retire de l'arbre. La
    ligne d'annonce n'existe donc pas au chargement, qui se fait sur
    l'onglet « carte ».

    La première version commençait par « rien à faire si la ligne est
    absente » : au bureau elle marchait, sur téléphone elle **sortait tout
    de suite sans rien faire**, en silence, et dix-huit tests s'arrêtaient
    plus loin sur une fiche qu'ils n'arrivaient pas à ouvrir. Un raccourci
    de sortie qui se déclenche pour une raison qu'on n'avait pas prévue est
    le §1bis appliqué à un helper : il rendait « déjà fait » là où la
    réponse juste était « pas encore visible ».
  */
  await ouvrirOnglet(page, 'progression')

  const annonce = page.getByTestId('list-masques')
  // Rien de replié — rien à faire. Le cas arrive sur les zones sans GR, et
  // se taire vaut mieux que d'échouer sur l'absence d'un bouton.
  if ((await annonce.count()) === 0) return

  /*
    On boucle sur **l'état final voulu** — plus rien n'est masqué — en
    tentant chaque geste à chaque tour, plutôt que de chercher un ordre sûr
    (§6ter).

    La première version cliquait le bouton directement. Elle marchait au
    bureau et expirait sur téléphone : sous le point de rupture, la liste
    vit derrière un onglet, et la feuille peut être repliée. Le bouton était
    dans le DOM — donc `count()` le trouvait — sans être atteignable, et
    vingt tests s'arrêtaient sur un `click` qui n'aboutissait jamais.

    Aucun de ces gestes n'est asserté : c'est la convergence qui l'est. Un
    `catch` ici n'avale pas une assertion, il avale une tentative.
  */
  await expect
    .poll(
      async () => {
        if ((await annonce.count()) === 0) return true
        await annonce
          .getByRole('button', { name: /tout afficher/i })
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        if ((await annonce.count()) === 0) return true
        // La feuille peut être repliée : la déplier est le seul geste qui
        // reste, l'onglet ayant déjà été ouvert plus haut.
        await page
          .getByTestId('sheet-handle')
          .click({ timeout: 1_000 })
          .catch(() => undefined)
        return (await annonce.count()) === 0
      },
      { timeout: 20_000 },
    )
    .toBe(true)
}

/**
 * Cocher une commande dont l'état coché vient du store, et **converger**.
 *
 * `locator.check()` clique puis vérifie l'état sur une brève fenêtre. C'est
 * une photo, et les commandes de Sentiers mettent un temps non nul à
 * répondre : `checked` y est calculé depuis le store (`checked={mode ===
 * ...}`), et la valeur ne revient qu'après un rendu React, parfois après une
 * écriture asynchrone — la précision de suivi passe même par une temporisation
 * de 250 ms.
 *
 * Mesuré le 27/08 : `jalon-franchi.spec.ts` a rougi sur
 * `tolerance-normal.check()` avec « Clicking the checkbox did not change its
 * state », **en suite complète uniquement**, sur un bouton que le rapport
 * d'erreur montre coché quelques millisecondes plus tard. C'est la troisième
 * fois que cette famille frappe (CLAUDE.md §6ter) : ce n'était ni un ordre ni
 * un défaut, mais un instant.
 *
 * Dix-huit appels à `.check()` disaient la même règle dans neuf fichiers —
 * §4ter. Ils passent tous par ici maintenant : cliquer, puis attendre l'état
 * voulu, avec l'assertion **dans** la boucle. Un clic réellement perdu fait
 * toujours échouer la convergence, chiffres à l'appui.
 */
export async function cocher(commande: Locator): Promise<void> {
  /*
    Ne cliquer que s'il y a quelque chose à cocher.

    Trouvé en revue de sprint, par la question inverse : « qu'est-ce que ce
    remplacement a retiré ? ». `.check()` ne fait rien sur une commande déjà
    cochée ; `.click()`, sur une **case**, la décoche. Les dix-huit appels
    remplacés n'exerçaient pas ce cas — la suite était verte — mais le piège
    était posé pour le suivant, sous un nom qui promet le contraire.

    Mesuré : `cocher` appelé deux fois sur `gros-texte` échouait à la seconde,
    la case ayant basculé. Un radio n'a pas ce défaut (recliquer le laisse
    coché), et c'est ce qui rendait le trou invisible.

    La convergence n'y perd rien : une commande décochée est cliquée puis
    attendue comme avant, et `toBeChecked` reste seul juge de l'état final.
  */
  if (!(await commande.isChecked())) await commande.click()
  await expect(commande).toBeChecked()
}

/**
 * Ouvre la fiche du GR 7 par la liste, zone du Pilat chargée et tous les
 * réseaux affichés.
 *
 * Nommé le 21/10 (sprint 3) quand un troisième fichier en a eu besoin :
 * la sonde axe des états et les règles de clavier. C'est la convergence qui
 * est assertée, pas chaque clic (§6ter) : au téléphone, la liste vit sous
 * « Progression » et la feuille peut intercepter le premier toucher.
 */
export async function ouvrirLaFicheDuGr7(page: Page, compact: boolean): Promise<void> {
  const fiche = page.getByTestId('itinerary-detail')
  await expect
    .poll(
      async () => {
        if (await fiche.isVisible().catch(() => false)) return true
        if (compact) await ouvrirOnglet(page, 'progression')
        await page
          .getByTestId('itinerary-list')
          .getByRole('button', { name: /GR 7/ })
          .first()
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        await page
          .getByTestId('itinerary-card-detail-link')
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        return false
      },
      { timeout: 30_000 },
    )
    .toBe(true)
}

/** Boucles locales servies à la place du jeu réel (568 ko en production). */
export async function mockBoucles(page: Page): Promise<void> {
  const features = [1, 2, 3, 4, 5].map((gid) => ({
    type: 'Feature',
    properties: { gid, nom: `Boucle ${String(gid)}`, commune_depart: 'Lyon' },
    geometry: {
      type: 'MultiLineString',
      coordinates: [
        Array.from({ length: 30 }, (_, i) => [
          4.8 + i * 0.001,
          45.7 + gid * 0.02,
        ]),
      ],
    },
  }))
  await page.route('**/data/boucles-metropole-lyon.json', (route) =>
    route.fulfill({ json: { type: 'FeatureCollection', features } }),
  )
}
