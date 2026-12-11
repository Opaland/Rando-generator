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
/** Les deux captures, décodées par le navigateur : le dépôt n'a pas de lecteur PNG. */
async function decoder(page: Page, images: string[]): Promise<number[][]> {
  return page.evaluate(async (liste) => {
    const charger = (b64: string) =>
      new Promise<HTMLImageElement>((ok) => {
        const i = new Image()
        i.onload = () => {
          ok(i)
        }
        i.src = `data:image/png;base64,${b64}`
      })
    const lire = (i: HTMLImageElement) => {
      const c = document.createElement('canvas')
      c.width = i.width
      c.height = i.height
      const g = c.getContext('2d')
      g?.drawImage(i, 0, 0)
      return [...(g?.getImageData(0, 0, i.width, i.height).data ?? [])]
    }
    return (await Promise.all(liste.map(charger))).map(lire)
  }, images)
}

interface Mesure {
  n: number
  minimum: number
  /** Pixels de la capture avec focus, ligne par ligne (RGBA). */
  avec: number[]
  largeur: number
}

/**
 * Les pixels qui changent au focus, **dans** la boîte de l'élément.
 *
 * Une mesure n'est retenue que si deux captures **sans** focus, prises de part
 * et d'autre de la capture avec focus, sont identiques : une carte qui se
 * recadre encore, un pourcentage qui change sur la poignée changeraient des
 * milliers de pixels et rendraient le test vert sans liseré (revue du 11/12,
 * §6ter). On recommence jusqu'à ce que la page se tienne.
 */
async function pixelsAuFocus(page: Page, selecteur: string): Promise<Mesure> {
  const el = page.locator(selecteur).first()
  const vue = page.viewportSize() ?? { width: 390, height: 844 }
  const r = await el.evaluate((e) => {
    const b = e.getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height }
  })
  const x = Math.max(0, Math.ceil(r.x))
  const y = Math.max(0, Math.ceil(r.y))
  const clip = {
    x,
    y,
    width: Math.min(vue.width, Math.floor(r.x + r.w)) - x,
    height: Math.min(vue.height, Math.floor(r.y + r.h)) - y,
  }
  const flou = () =>
    el.evaluate((e) => {
      ;(e as HTMLElement).blur()
    })
  const resultat: { mesure?: Mesure } = {}
  await expect
    .poll(
      async () => {
        await flou()
        const avant = (await page.screenshot({ clip })).toString('base64')
        // Une touche d'abord : le focus posé ensuite est « au clavier »
        // (`:focus-visible`), comme celui de la personne qui tabule.
        await page.keyboard.press('Shift')
        await el.focus()
        const avec = (await page.screenshot({ clip })).toString('base64')
        await flou()
        const apres = (await page.screenshot({ clip })).toString('base64')
        if (avant !== apres) return false
        const [da = [], db = []] = await decoder(page, [avec, apres])
        let n = 0
        for (let k = 0; k < da.length; k += 4) {
          if (da[k] !== db[k] || da[k + 1] !== db[k + 1] || da[k + 2] !== db[k + 2]) n++
        }
        // Contour de 2 px autour de la boîte visible : 2 × 2 × (largeur +
        // hauteur), moins les quatre coins comptés deux fois.
        resultat.mesure = { n, minimum: 4 * (clip.width + clip.height) - 16, avec: da, largeur: clip.width }
        return true
      },
      { timeout: 15_000, message: 'la page ne se tient pas entre deux captures sans focus' },
    )
    .toBe(true)
  if (!resultat.mesure) throw new Error('aucune mesure')
  return resultat.mesure
}

const auMoins = (m: Mesure) => m.n >= m.minimum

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
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
  const mesure = await pixelsAuFocus(page, '.maplibregl-canvas')
  expect(auMoins(mesure), `${mesure.n} pixels changent, ${mesure.minimum} demandés`).toBe(true)
})

/**
 * Le liseré du canevas garde son halo : clair contre le bord, puis rouge.
 *
 * Posé sur la carte, un trait rouge seul se confond avec les tracés
 * parcourus, du même rouge — c'est pour cela que la règle globale l'entoure
 * de clair et de sombre (`src/index.css`). Sur le canevas, cette ombre est
 * extérieure et le conteneur l'écrêtait : il ne restait que le rouge (revue
 * du 11/12). On lit la couleur au bord gauche, au tiers de la hauteur, là
 * où la carte n'est recouverte de rien.
 */
test('canevas de carte : le liseré garde son halo clair', async ({ page }) => {
  await preparer(page)
  await ouvrirOnglet(page, 'carte')
  await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
  const m = await pixelsAuFocus(page, '.maplibregl-canvas')
  const papier = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--papier-rvb').split(',').map(Number),
  )
  const ligne = Math.floor(m.avec.length / 4 / m.largeur / 3)
  const pixel = (col: number) => m.avec.slice((ligne * m.largeur + col) * 4, (ligne * m.largeur + col) * 4 + 3)
  const proche = (a: number[], b: number[]) => a.every((v, k) => Math.abs(v - (b[k] ?? 0)) <= 8)
  expect(proche(pixel(0), papier), `bord du canevas : ${pixel(0).join(',')} au lieu du papier ${papier.join(',')}`).toBe(true)
})
