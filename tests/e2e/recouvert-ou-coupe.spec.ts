import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  activerLeGrosTexte,
  afficherTousLesReseaux,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Les défauts de l'audit du 30/12 (#1158 à #1161) : des commandes couvertes,
 * un focus invisible, un texte perdu, à des tailles qu'aucune autre sonde ne
 * prenait — tablette debout, téléphone couché, texte du navigateur doublé.
 */
async function chargerLePilat(page: Page, gros = false): Promise<void> {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await mockElevation(page)
  await page.goto('/')
  await fermerLeGuide(page)
  const compact = (page.viewportSize()?.width ?? 0) <= 800
  if (gros) {
    await activerLeGrosTexte(page, compact)
    if (compact) await ouvrirOnglet(page, 'carte')
  }
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
}

/** Points peints sur neuf, commande par commande ; la boussole s'efface sur un écran bas. */
async function pointsPeints(page: Page, selecteur: string): Promise<number[]> {
  return page.locator(selecteur).evaluateAll((elements) =>
    elements.filter((e) => e.checkVisibility()).map((e) => {
      const b = e.getBoundingClientRect()
      let n = 0
      for (const fx of [0.2, 0.5, 0.8]) {
        for (const fy of [0.2, 0.5, 0.8]) {
          const p = document.elementFromPoint(b.x + b.width * fx, b.y + b.height * fy)
          if (p && e.contains(p)) n += 1
        }
      }
      return n
    }),
  )
}

const COMMANDES =
  '.maplibregl-ctrl-zoom-in, .maplibregl-ctrl-zoom-out, .maplibregl-ctrl-compass, [data-testid="locate-toggle"], [data-testid="demarrer-rapide"]'

for (const [width, height] of [
  [810, 1080],
  [834, 1112],
  [1000, 800],
  [900, 600],
  [1024, 768],
  [1024, 600],
  [1024, 500],
  [844, 390],
  [932, 430],
] as const) {
  for (const gros of [false, true]) {
    test.describe(`${String(width)} × ${String(height)}${gros ? ', gros texte' : ''}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true })

      test('fiche ou tracé ouvert, le zoom se touche (#1158)', async ({ page }) => {
        const touchables = height <= 480 ? [9, 9, 9, 9] : [9, 9, 9, 9, 9]
        await chargerLePilat(page, gros)
        await page.getByTestId('custom-draw').click()
        await expect(page.getByTestId('route-drawer-save')).toBeVisible()
        await expect.poll(() => pointsPeints(page, COMMANDES), 'tracé').toEqual(touchables)
        await page.getByTestId('route-drawer-close').click()

        await ouvrirLaFicheDuGr7(page, false)
        await expect.poll(() => pointsPeints(page, COMMANDES), 'fiche').toEqual(touchables)
        // La légende du sol et des fermetures reste là où elle tient.
        if (width > 1000) {
          await expect.poll(async () => (await pointsPeints(page, '[data-testid="map-legend"]'))[0]).toBe(9)
        }
        // Ni l'une ni l'autre ne déborde sur le panneau.
        const surLePanneau = () =>
          page.locator(COMMANDES).evaluateAll((commandes) => {
            const bord = document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect().right ?? 0
            return commandes.filter((c) => c.checkVisibility() && c.getBoundingClientRect().left < bord).length
          })
        await expect.poll(surLePanneau).toBe(0)
      })
    })
  }
}

test.describe('tablette', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true })

  test('tournée fiche ouverte, « Ma position » retrouve sa place (#1158)', async ({ page }) => {
    await chargerLePilat(page)
    const ecart = () =>
      page.evaluate(() => {
        const zoom = document.querySelector('.maplibregl-ctrl-top-right')?.getBoundingClientRect().bottom ?? 0
        const depart = document.querySelector('[data-testid="demarrer-rapide"]')?.getBoundingClientRect().top ?? 999
        return Math.round(depart - zoom)
      })
    await expect.poll(ecart).toBeLessThan(20)
    const avant = await ecart()
    await ouvrirLaFicheDuGr7(page, true)
    await page.setViewportSize({ width: 900, height: 768 })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--bas-des-commandes')))
      .toMatch(/^[34]\d\dpx$/)
    await page.getByTestId('itinerary-detail-close').click()
    await page.setViewportSize({ width: 768, height: 1024 })
    await expect.poll(ecart).toBe(avant)
  })

  test('une feuille en grand au contenu court couvre la carte (#1159)', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockTilesOk(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await ouvrirOnglet(page, 'progression')
    const feuille = page.getByTestId('sidebar')
    await expect(feuille).toHaveAttribute('data-position', 'moitie')
    await page.getByTestId('sheet-handle').click()
    await expect(feuille).toHaveAttribute('data-position', 'pleine')
    const carteVisible = () =>
      page.evaluate(() => {
        const haut = document.querySelector('[data-testid="layout"]')?.getBoundingClientRect().top ?? 0
        return (document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect().top ?? 999) - haut
      })
    await expect.poll(carteVisible).toBeLessThanOrEqual(24)
  })
})

/** Les arrêts de tabulation dont aucun point n'est peint. */
async function arretsInvisibles(page: Page): Promise<string[]> {
  const invisibles: string[] = []
  let premier: string | null = null
  await page.getByTestId('sheet-handle').focus()
  for (let i = 0; i < 150; i += 1) {
    await page.keyboard.press('Tab')
    const arret = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const e = document.activeElement
      if (!(e instanceof HTMLElement || e instanceof SVGElement) || e === document.body) return null
      const b = e.getBoundingClientRect()
      const etiquette = e instanceof HTMLInputElement ? e.labels?.[0] : undefined
      let peint = false
      for (const fx of [0.05, 0.25, 0.5, 0.75, 0.95]) {
        for (const fy of [0.02, 0.25, 0.5, 0.75, 0.95]) {
          const p = document.elementFromPoint(b.x + b.width * fx, b.y + b.height * fy)
          if (p && (e.contains(p) || etiquette?.contains(p))) peint = true
        }
      }
      const nom = e.dataset.testid ?? e.getAttribute('aria-label') ?? e.textContent
      return { nom: nom.trim().slice(0, 40), peint }
    })
    if (arret === null) continue
    if (premier === null) premier = arret.nom
    else if (arret.nom === premier) return invisibles
    if (!arret.peint) invisibles.push(arret.nom)
  }
  throw new Error('la tabulation n’a pas fait le tour')
}

test.describe('téléphone couché, feuille en grand', () => {
  test.use({ viewport: { width: 740, height: 360 }, hasTouch: true })

  test('aucun arrêt au clavier n’est caché, et les commandes reviennent (#1159)', async ({ page }) => {
    await chargerLePilat(page)
    for (const onglet of ['sorties', 'progression', 'reglages', 'carte'] as const) {
      await ouvrirOnglet(page, onglet)
      // Zone chargée, « Carte » replie la feuille : on la rouvre à la poignée.
      if (onglet === 'carte') await page.getByTestId('sheet-handle').click()
      await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'pleine')
      expect.soft(await arretsInvisibles(page), onglet).toEqual([])
    }
    // La région qui annonce la zone reste lue.
    await expect(page.getByTestId('zone-annonce')).not.toHaveCSS('visibility', 'hidden')
    await page.getByTestId('sheet-handle').click()
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
    await expect(page.getByTestId('locate-toggle')).toHaveCSS('visibility', 'visible')
    await page.getByTestId('locate-toggle').focus()
    await expect(page.getByTestId('locate-toggle')).toBeFocused()
  })
})

test.describe('téléphone couché, premier lancement', () => {
  test.use({ viewport: { width: 740, height: 360 }, hasTouch: true })

  test('fermer le guide au clavier ne perd pas le focus (#1159)', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockTilesOk(page)
    await page.goto('/')
    await page.getByTestId('onboarding-fermer').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('onboarding')).toHaveCount(0)
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'pleine')
    await expect(page.getByTestId('sheet-handle')).toBeFocused()
  })
})

test.describe('guide et fiche, au téléphone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true })

  async function fautes(page: Page): Promise<string[]> {
    const { violations } = await new AxeBuilder({ page })
      .withRules(['scrollable-region-focusable', 'heading-order'])
      .exclude('.maplibregl-map')
      .analyze()
    return violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  }

  test('le guide défile au clavier (#1160)', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockTilesOk(page)
    await page.goto('/')
    const corps = page.getByTestId('guide-corps')
    await expect.poll(() => corps.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeGreaterThan(4)
    await expect.poll(() => fautes(page)).toEqual([])
    await corps.focus()
    await page.keyboard.press('End')
    await expect.poll(() => corps.evaluate((e) => e.scrollTop)).toBeGreaterThan(0)
  })

  test('les titres de la fiche ne sautent aucun niveau (#1160)', async ({ page }) => {
    await chargerLePilat(page)
    await ouvrirLaFicheDuGr7(page, true)
    expect(await fautes(page)).toEqual([])
    await expect(
      page.getByTestId('itinerary-detail').getByRole('heading', { level: 2 }),
    ).toHaveText('GR 7')
  })
})

for (const [width, height, double] of [
  [320, 568, true],
  [360, 740, true],
  [390, 844, true],
  [320, 568, false],
] as const) {
  test.describe(`légende et fiche, ${String(width)} × ${String(height)}${double ? ' à 200 %' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    test('« Ma position » ne se pose pas sur la légende (#1161)', async ({ page }) => {
      if (double) await doublerLeTexte(page)
      await chargerLePilat(page)
      await expect(page.getByTestId('map-legend')).toBeVisible()
      await ouvrirLaFicheDuGr7(page, true)
      const recouvrement = () =>
        page.evaluate(() => {
          const boite = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
          const legende = boite('map-legend')
          const bouton = boite('locate-toggle')
          const fiche = boite('itinerary-detail')
          if (!legende || !bouton || !fiche) return 'absent'
          if (legende.height === 0) return 'effacée'
          return legende.bottom <= Math.min(bouton.top, fiche.top) ? 'libre' : 'couverte'
        })
      // À taille ordinaire, elle reste : rien n'est effacé sans raison.
      await expect.poll(recouvrement).toBe(double ? 'effacée' : 'libre')
      await page.getByTestId('itinerary-detail-close').click()
      await expect(page.getByTestId('map-legend')).toBeVisible()
    })
  })
}

/** Le texte doublé par le navigateur (WCAG 1.4.4), posé avant le premier rendu. */
async function doublerLeTexte(page: Page): Promise<void> {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%'
    })
  })
}

for (const [width, height] of [
  [320, 568],
  [360, 740],
] as const) {
  test.describe(`texte à 200 %, ${String(width)} × ${String(height)}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    test('le guide ne déborde pas, la poignée ne cache rien (#1161)', async ({ page }) => {
      await doublerLeTexte(page)
      await mockExternalNetwork(page)
      await mockTilesOk(page)
      await page.goto('/')
      await expect(page.getByTestId('guide-dialogue')).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const depasse = () =>
        page.getByTestId('guide-dialogue').evaluate((e) => {
          const b = e.getBoundingClientRect()
          return b.left < 0 || b.right > innerWidth
        })
      await expect.poll(depasse).toBe(false)
      await fermerLeGuide(page)

      // Repliée, la feuille montre sa poignée entière.
      const texte = page.getByTestId('sheet-handle-texte')
      const reste = () =>
        texte.evaluate((e) => {
          const feuille = e.closest('[data-testid="sidebar"]')
          return (feuille?.getBoundingClientRect().bottom ?? 0) - e.getBoundingClientRect().bottom
        })
      await expect.poll(reste).toBeGreaterThanOrEqual(0)

      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('sheet-handle').click()
      await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', /moitie|pleine/)
      expect(await arretsInvisibles(page)).toEqual([])
    })
  })
}

test.describe('texte à 200 %, 320 × 568, fiche puis tracé', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true })

  test('la poignée agrandie ne mange ni la fiche, ni « Ma position » (#1161)', async ({ page }) => {
    await doublerLeTexte(page)
    await chargerLePilat(page)
    await ouvrirLaFicheDuGr7(page, true)
    // La moitié de l'écran, poignée ordinaire et onglets déduits (#80).
    const attendue = await page.evaluate(() => {
      const barre = document.querySelector('[data-testid="barre-onglets"]')
      return innerHeight / 2 - 52 - (barre?.getBoundingClientRect().height ?? 0)
    })
    const hauteur = () =>
      page.getByTestId('itinerary-detail').evaluate((e) => e.getBoundingClientRect().height)
    await expect.poll(hauteur).toBeGreaterThanOrEqual(attendue - 1)
    await page.getByTestId('itinerary-detail-close').click()

    await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('custom-draw').click()
    await expect(page.getByTestId('route-drawer')).toBeVisible()
    const haut = () => page.getByTestId('locate-toggle').evaluate((e) => e.getBoundingClientRect().top)
    await expect.poll(haut).toBeGreaterThanOrEqual(0)
  })
})

for (const [nom, width, height, gros] of [
  ['320 px en gros texte', 320, 568, true],
  ['320 px à 200 %', 320, 568, false],
  ['1280 px à 200 %', 1280, 800, false],
] as const) {
  test.describe(nom, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 800 })

    test('le nom de l’itinéraire se lit en entier dans sa fiche (#1161)', async ({ page }) => {
      if (!gros) await doublerLeTexte(page)
      await chargerLePilat(page, gros)
      await ouvrirLaFicheDuGr7(page, width < 800)
      const sous = page.getByTestId('itinerary-detail').locator('header p').first()
      await expect(sous).toHaveText('GR 7 — Traversée du Pilat')
      await expect.poll(() => sous.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
    })
  })
}
