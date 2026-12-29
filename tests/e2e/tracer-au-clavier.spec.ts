import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  fermerLeGuide,
  hasMap,
  mockElevation,
  mockExternalNetwork,
  ouvrirOnglet,
  waitForMapReady,
} from './helpers.ts'

/**
 * Tracer un itinéraire sans souris (#758, audit du 02/12, A10, WCAG 2.1.1).
 *
 * La mise en place (zone, réseaux) passe par les aides communes ; dès
 * « Tracer sur la carte », plus rien ne touche la souris.
 *
 * Géométrie de la fixture Pilat (lat 45,4) : 4,500 → 4,505 → 4,510 → 4,520 →
 * 4,530. L'accroche va jusqu'à 150 m ; au zoom 14, une flèche fait 100 px,
 * soit environ 335 m.
 */
interface Carte {
  jumpTo: (o: { center?: [number, number]; zoom?: number }) => void
  panBy: (d: [number, number], o: { duration: number }) => void
  project: (p: [number, number]) => { x: number; y: number }
  getContainer: () => HTMLElement
  getCenter: () => { lng: number }
  isMoving: () => boolean
}

async function ouvrirLeTrace(page: Page, compact: boolean): Promise<void> {
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
  if (compact) await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('custom-draw').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('route-drawer')).toBeVisible()
  await waitForMapReady(page)
  await arretee(page)
}

const arretee = (page: Page) =>
  page.waitForFunction(
    () => !(window as unknown as { __sentiersMap: Carte }).__sentiersMap.isMoving(),
  )

/** Tab jusqu'à l'élément voulu : échoue si le clavier n'y mène pas. */
async function tabulerJusqua(page: Page, selecteur: string): Promise<void> {
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate((s) => document.activeElement?.matches(s) === true, selecteur)) return
  }
  throw new Error(`Tab n'atteint jamais ${selecteur}`)
}

/** Glisse la carte pour amener un lieu sous le viseur affiché. */
async function amenerSousLeViseur(page: Page, lieu: [number, number]): Promise<void> {
  await page.evaluate((p) => {
    const carte = (window as unknown as { __sentiersMap: Carte }).__sentiersMap
    carte.jumpTo({ center: p, zoom: 14 })
    const v = document.querySelector('[data-testid="viseur-trace"]')?.getBoundingClientRect()
    if (!v) throw new Error('pas de viseur')
    const cadre = carte.getContainer().getBoundingClientRect()
    const ici = carte.project(p)
    carte.panBy(
      [ici.x - (v.x + v.width / 2 - cadre.x), ici.y - (v.y + v.height / 2 - cadre.y)],
      { duration: 0 },
    )
  }, lieu)
  await arretee(page)
}

test.describe('PC', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('tracer, puis enregistrer, au clavier seul', async ({ page }) => {
    await ouvrirLeTrace(page, false)
    const stats = page.getByTestId('route-drawer-stats')
    await expect(stats).toHaveRole('status')

    await tabulerJusqua(page, '[data-testid="route-drawer-clavier"]')
    await expect(page.getByTestId('viseur-trace')).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(page.locator('.maplibregl-canvas')).toBeFocused()
    await expect(page.getByTestId('viseur-trace')).toBeVisible()
    // L'Entrée qui a ouvert la carte n'a rien posé.
    await expect(stats).toContainText('0 étape')

    await amenerSousLeViseur(page, [4.5, 45.4])
    await page.keyboard.press('Enter')
    await expect(stats).toContainText('1 étape')

    // Deux flèches : environ 670 m vers l'est, à portée de 4,510.
    const lng = () =>
      page.evaluate(
        () => (window as unknown as { __sentiersMap: Carte }).__sentiersMap.getCenter().lng,
      )
    for (let i = 0; i < 2; i++) {
      const avant = await lng()
      await page.keyboard.press('ArrowRight')
      await expect.poll(lng).toBeGreaterThan(avant)
      await arretee(page)
    }
    await page.keyboard.press('Space')
    await expect(stats).toContainText('2 étapes')
    // Bien le sommet suivant, et non deux fois le même.
    await expect(stats).toContainText(/0,[1-9]\d* km|[1-9]\d{2} m/)

    await tabulerJusqua(page, '[data-testid="route-drawer-name"]')
    await expect(page.getByTestId('viseur-trace')).toHaveCount(0)
    await page.keyboard.type('Tracée au clavier')
    await tabulerJusqua(page, '[data-testid="route-drawer-save"]')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('route-drawer')).toHaveCount(0)
    await expect(page.getByTestId('custom-list')).toContainText('Tracée au clavier')
  })

  test('touche maintenue : une seule étape ; hors tracé : aucune', async ({ page }) => {
    await ouvrirLeTrace(page, false)
    const stats = page.getByTestId('route-drawer-stats')
    await tabulerJusqua(page, '[data-testid="route-drawer-clavier"]')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('viseur-trace')).toBeVisible()
    await amenerSousLeViseur(page, [4.5, 45.4])
    // Playwright marque `repeat` les appuis qui suivent sans relâcher.
    for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expect(stats).toContainText('1 étape')
    // Une deuxième, voulue : si la rafale en avait posé, on en lirait cinq.
    await page.keyboard.press('Enter')
    await expect(stats).toContainText('2 étapes')

    await tabulerJusqua(page, '[data-testid="route-drawer-close"]')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('route-drawer')).toHaveCount(0)
    await page.locator('.maplibregl-canvas').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('viseur-trace')).toHaveCount(0)
    await page.locator('.maplibregl-canvas').blur()
    // Rien n'a été posé en coulisse : le tracé rouvert repart de zéro.
    await page.getByTestId('custom-draw').focus()
    await page.keyboard.press('Enter')
    await expect(stats).toContainText('0 étape')
  })
})

/**
 * Le panneau couvre ici le milieu de la carte : le viseur doit en sortir, et
 * l'étape se poser sous lui, pas au milieu de la carte.
 */
for (const vue of [
  { nom: 'téléphone, clavier branché', width: 390, height: 844, compact: true },
  { nom: 'carte étroite', width: 1024, height: 768, compact: false },
]) {
  test.describe(vue.nom, () => {
    test.use({
      viewport: { width: vue.width, height: vue.height },
      hasTouch: vue.compact,
    })

    test('le viseur est peint hors du panneau, et l’étape se pose dessous', async ({ page }) => {
      await ouvrirLeTrace(page, vue.compact)
      // La feuille met 0,2 s à se replier.
      await expect
        .poll(() =>
          page
            .getByTestId('sidebar')
            .evaluate((e) => e.getAnimations().length),
        )
        .toBe(0)
      await tabulerJusqua(page, '.maplibregl-canvas')
      await expect(page.getByTestId('viseur-trace')).toBeVisible()

      const mesure = () =>
        page.evaluate(() => {
          const v = document.querySelector('[data-testid="viseur-trace"]')?.getBoundingClientRect()
          const canevas = document.querySelector('.maplibregl-canvas')
          const c = canevas?.getBoundingClientRect()
          if (!v || !c) return null
          const x = v.x + v.width / 2
          const y = v.y + v.height / 2
          return {
            // Il laisse passer le pointeur : c'est la carte qu'on doit trouver.
            surLaCarte: (
              [
                [x, y],
                [v.left, y],
                [v.right, y],
                [x, v.top],
                [x, v.bottom],
              ] as [number, number][]
            ).every(([px, py]) => document.elementFromPoint(px, py) === canevas),
            ecart: Math.hypot(x - (c.x + c.width / 2), y - (c.y + c.height / 2)),
          }
        })
      await expect.poll(async () => (await mesure())?.surLaCarte).toBe(true)
      // Au-delà de 150 m (45 px au zoom 14), viser le milieu de la carte
      // échouerait : sans cet écart, la suite ne prouverait rien (§1).
      expect((await mesure())?.ecart ?? 0).toBeGreaterThan(60)

      await amenerSousLeViseur(page, [4.5, 45.4])
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('route-drawer-stats')).toContainText('1 étape')
    })
  })
}
