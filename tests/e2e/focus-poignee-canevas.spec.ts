import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Issue #750 (audit du 02/12, A3 et A4, WCAG 2.4.7) : la poignée de la
 * feuille repliée et le canevas de carte prennent le focus sans qu'aucun
 * pixel ne change.
 *
 * `regles-de-clavier.spec.ts` ne pouvait pas le voir : il ne juge que les
 * arrêts dont le **centre** est peint par eux-mêmes, et le centre de la
 * poignée repliée tombe sous la fiche, celui du canevas sous la poignée.
 * Ici on photographie leur boîte entière (rognée à l'écran), avec et sans
 * focus, dans l'état exact de l'audit — `data-position=repliee` vérifié
 * avant de mesurer (#790) — et l'on compte les pixels qui changent.
 */

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

async function preparer(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await mockElevation(page)
  await page.goto('/')
  // Deux captures séparées d'une animation diffèrent toujours : coupées,
  // comme dans regles-de-clavier.spec.ts.
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' })
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', { timeout: 15_000 })
}

/**
 * Les pixels qui changent au focus, **dans** la boîte de l'élément, et le
 * minimum demandé.
 *
 * Le minimum n'est pas inventé : c'est celui de WCAG 2.4.13 (Focus
 * Appearance, AAA) — une aire au moins égale à celle d'un contour de 2 px
 * autour de l'élément. « Au moins un pixel » ne suffisait pas : la première
 * version de ce test passait sur 41 pixels de coins arrondis, que personne
 * ne voit (§1bis). On ne compte que l'intérieur, parce que le panneau écrête
 * tout ce qui dépasse. Le contraste de l'indicateur, l'autre moitié du
 * critère, est gardé par `focus-contraste.spec.ts`.
 */
async function pixelsAuFocus(page: Page, selecteur: string): Promise<{ n: number; minimum: number }> {
  const el = page.locator(selecteur).first()
  // Une touche d'abord : le focus posé ensuite est « au clavier »
  // (`:focus-visible`), comme celui de la personne qui tabule.
  await page.keyboard.press('Shift')
  await el.focus()
  await expect.poll(() => el.evaluate((e) => e === document.activeElement)).toBe(true)
  const r = await el.evaluate((e) => {
    const b = e.getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height }
  })
  const x = Math.max(0, Math.ceil(r.x))
  const y = Math.max(0, Math.ceil(r.y))
  const clip = {
    x,
    y,
    width: Math.min(390 - x, Math.floor(r.w)),
    height: Math.min(844 - y, Math.floor(r.h)),
  }
  const avec = (await page.screenshot({ clip })).toString('base64')
  await el.evaluate((e) => {
    ;(e as HTMLElement).blur()
  })
  const sans = (await page.screenshot({ clip })).toString('base64')
  // Décodées par le navigateur : le dépôt n'a pas de lecteur PNG.
  const n = await page.evaluate(async ([a, b]) => {
    const charger = (s: string) =>
      new Promise<HTMLImageElement>((ok) => {
        const i = new Image()
        i.onload = () => {
          ok(i)
        }
        i.src = `data:image/png;base64,${s}`
      })
    const lire = (i: HTMLImageElement) => {
      const c = document.createElement('canvas')
      c.width = i.width
      c.height = i.height
      const g = c.getContext('2d')
      g?.drawImage(i, 0, 0)
      return g?.getImageData(0, 0, i.width, i.height).data ?? new Uint8ClampedArray()
    }
    const [da, db] = (await Promise.all([charger(a), charger(b)])).map(lire)
    let compte = 0
    for (let k = 0; k < da.length; k += 4) {
      if (da[k] !== db[k] || da[k + 1] !== db[k + 1] || da[k + 2] !== db[k + 2]) compte++
    }
    return compte
  }, [avec, sans] as const)
  // Contour de 2 px autour de la boîte visible : 2 × 2 × (largeur + hauteur),
  // moins les quatre coins comptés deux fois.
  const minimum = 4 * (clip.width + clip.height) - 16
  return { n, minimum }
}

const auMoins = (m: { n: number; minimum: number }) => m.n >= m.minimum

test('poignée de la feuille repliée, fiche ouverte : le focus se voit', async ({ page }) => {
  await preparer(page)
  await afficherTousLesReseaux(page)
  await ouvrirLaFicheDuGr7(page, true)
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
  const mesure = await pixelsAuFocus(page, '[data-testid="sheet-handle"]')
  expect(auMoins(mesure), `${mesure.n} pixels changent, ${mesure.minimum} demandés`).toBe(true)
})

test('poignée de la feuille repliée, tracé ouvert : le focus se voit', async ({ page }) => {
  await preparer(page)
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('custom-draw').click()
  await expect(page.getByTestId('route-drawer')).toBeVisible()
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
  const mesure = await pixelsAuFocus(page, '[data-testid="sheet-handle"]')
  expect(auMoins(mesure), `${mesure.n} pixels changent, ${mesure.minimum} demandés`).toBe(true)
})

test('canevas de carte : le focus se voit', async ({ page }) => {
  await preparer(page)
  await ouvrirOnglet(page, 'carte')
  const mesure = await pixelsAuFocus(page, '.maplibregl-canvas')
  expect(auMoins(mesure), `${mesure.n} pixels changent, ${mesure.minimum} demandés`).toBe(true)
})
