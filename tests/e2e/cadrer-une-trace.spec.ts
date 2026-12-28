import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { buildGpx, mockExternalNetwork } from './helpers.ts'

/**
 * Issue #743 (audit du 02/12, U7) — importer une trace, ou l'ouvrir, ne la
 * montrait pas : centre et zoom identiques avant et après (z 9,6), et la
 * trace faisait quelques pixels. Un clic sur un itinéraire, lui, cadrait.
 *
 * La trace de `buildGpx` court de 4,5° à 4,53° E, à 45,4° N : un peu plus de
 * deux kilomètres. Ce qui est gardé : une fois la carte immobile, elle
 * contient toute la trace **et** s'y serre — moins de 0,2° de large, quand
 * la vue de la zone en fait bien plus.
 */
test.use({ viewport: { width: 1280, height: 900 } })

interface Vue {
  ouest: number
  sud: number
  est: number
  nord: number
}

function vue(page: Page): Promise<Vue | null> {
  return page.evaluate((): Vue | null => {
    const map = (
      window as unknown as {
        __sentiersMap?: {
          isMoving: () => boolean
          getBounds: () => {
            getWest: () => number
            getSouth: () => number
            getEast: () => number
            getNorth: () => number
          }
        }
      }
    ).__sentiersMap
    if (!map || map.isMoving()) return null
    const b = map.getBounds()
    return { ouest: b.getWest(), sud: b.getSouth(), est: b.getEast(), nord: b.getNorth() }
  })
}

async function attendreLaTraceCadree(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const v = await vue(page)
        if (!v) return 'en vol'
        const contient =
          v.ouest <= 4.5 && v.est >= 4.53 && v.sud <= 45.4 && v.nord >= 45.4
        const serre = v.est - v.ouest < 0.2
        return contient && serre ? 'cadrée' : JSON.stringify(v)
      },
      { timeout: 10_000, message: 'la carte ne cadre pas la trace' },
    )
    .toBe('cadrée')
}

async function avecLaZone(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
}

test('importer une trace la cadre', async ({ page }) => {
  await avecLaZone(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0), 'utf-8'),
  })
  await attendreLaTraceCadree(page)
})

test('ouvrir une trace la cadre', async ({ page }) => {
  await avecLaZone(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0), 'utf-8'),
  })
  /*
    L'import cadre d'abord, et il faut l'avoir laissé finir : `setInputFiles`
    rend la main avant la fin de l'import, et son cadrage arrivait après
    l'éloignement — le test passait alors sans que l'ouverture cadre quoi
    que ce soit (revue de fin de passage du 21/12, §1).
  */
  await attendreLaTraceCadree(page)
  await page.evaluate(() => {
    const map = (
      window as unknown as { __sentiersMap?: { jumpTo: (o: unknown) => void } }
    ).__sentiersMap
    map?.jumpTo({ center: [5.5, 46], zoom: 7 })
  })
  await expect
    .poll(() =>
      page.evaluate(() => {
        const map = (
          window as unknown as {
            __sentiersMap?: { isMoving: () => boolean; getZoom: () => number }
          }
        ).__sentiersMap
        return map && !map.isMoving() ? Math.round(map.getZoom()) : null
      }),
    )
    .toBe(7)
  // C'est maintenant l'ouverture, et elle seule, qui doit cadrer.
  await page.getByTestId('track-toggle-sortie.gpx').click()
  await attendreLaTraceCadree(page)
})

/** Une trace nord-sud : sa hauteur est ce qu'une feuille peut cacher. */
function gpxNordSud(): string {
  const points: string[] = []
  for (let lat = 45.38; lat <= 45.42; lat += 0.0005) {
    points.push(`<trkpt lat="${lat.toFixed(4)}" lon="4.5000"></trkpt>`)
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="e2e" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><trkseg>${points.join('\n')}</trkseg></trk>
</gpx>`
}

test.describe('au téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  /*
    Relecture adverse : le cadrage d'une trace ne réservait pas la marge de
    la feuille, comme le font déjà celui de la zone et celui de la fiche
    (#80, #668, #704). La trace se cadrait dans toute la hauteur de la carte,
    sa moitié basse sous la feuille.
  */
  test('la trace cadrée n’est pas sous la feuille', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await page.getByTestId('onboarding-fermer').click()
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    await page.getByTestId('onglet-sorties').click()
    await page.getByTestId('gpx-input').setInputFiles({
      name: 'nord-sud.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxNordSud(), 'utf-8'),
    })

    // Le point le plus au sud est le plus bas à l'écran : c'est lui que la
    // feuille cache d'abord.
    const cadree = () =>
      expect
      .poll(
        () =>
          page.evaluate(() => {
            const map = (
              window as unknown as {
                __sentiersMap?: {
                  isMoving: () => boolean
                  project: (p: [number, number]) => { x: number; y: number }
                  getContainer: () => HTMLElement
                }
              }
            ).__sentiersMap
            if (!map || map.isMoving()) return 'en vol'
            const feuille = document
              .querySelector('[data-testid="sidebar"]')
              ?.getBoundingClientRect()
            const carte = map.getContainer().getBoundingClientRect()
            const haut = feuille ? feuille.top : carte.bottom
            const nord = carte.top + map.project([4.5, 45.42]).y
            const sud = carte.top + map.project([4.5, 45.38]).y
            /*
              Cadrée, c'est entière dans la partie libre de la carte **et**
              serrée : au moins la moitié de sa hauteur. Sans la seconde
              condition, la vue de la zone — où la trace fait quelques
              pixels — passait sans qu'aucun cadrage ait eu lieu (§1, vu
              vert sans correctif).

              Libre commence sous la légende, qui cachait le nord (#1033).
            */
            const legende = document
              .querySelector('[data-testid="map-legend"]')
              ?.getBoundingClientRect()
            if (!legende) return 'pas de légende'
            const debut = legende.bottom
            const libre = haut - debut
            const entiere = nord > debut && sud < haut
            const serree = sud - nord > libre / 2
            return entiere && serree
              ? 'au-dessus de la feuille'
              : `trace de y=${String(Math.round(nord))} à ${String(Math.round(sud))}, feuille à ${String(Math.round(haut))}`
          }),
        { timeout: 10_000 },
      )
      .toBe('au-dessus de la feuille')
    await cadree()

    // Le compte du réseau du Département finit après le cadrage et ajoute une
    // ligne à la légende : le nord repassait dessous (#1033).
    await page.getByTestId('map-legend').evaluate((e: HTMLElement) => {
      e.append(Object.assign(document.createElement('div'), { textContent: 'Une ligne de plus' }))
    })
    await cadree()
  })
})
