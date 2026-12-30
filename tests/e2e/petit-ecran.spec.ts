import { test, expect, type Page } from '@playwright/test'
import pilat from '../fixtures/overpass/pilat.json' with { type: 'json' }
import {
  activerLeGrosTexte,
  afficherTousLesReseaux,
  fermerLeGuide,
  mockBoucles,
  mockExternalNetwork,
  openDetailFromMap,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
  retenirLaReponse,
} from './helpers.ts'

/**
 * Ce qu'un petit écran cachait ou faisait toucher à tort, relevé le 29/12 en
 * regardant ce qui est peint (issues #887, #989, #1038).
 */

/**
 * Part des points de l'élément où c'est bien lui qui est peint. Pris entre 20
 * et 80 % de chaque côté : les coins d'un bouton rond ne sont pas à lui.
 */
async function partPeinte(page: Page, selecteur: string): Promise<number> {
  return page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return 0
    const r = e.getBoundingClientRect()
    let siens = 0
    const parts = [0.2, 0.35, 0.5, 0.65, 0.8]
    for (const i of parts) {
      for (const j of parts) {
        const p = document.elementFromPoint(r.x + r.width * i, r.y + r.height * j)
        if (p && e.contains(p)) siens++
      }
    }
    return siens / 25
  }, selecteur)
}

const parTestId = (id: string) => `[data-testid="${id}"]`

async function demarrer(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
}

async function chargerLePilat(page: Page): Promise<void> {
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraires', { timeout: 15_000 })
}

for (const [width, height] of [[320, 568], [390, 844]] as const) {
  test.describe(`téléphone debout ${String(width)} × ${String(height)}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    test('la fiche ne dépasse pas de la feuille ouverte par-dessus, et revient', async ({ page }) => {
      await demarrer(page)
      await chargerLePilat(page)
      await ouvrirLaFicheDuGr7(page, true)
      // Témoin : elle est bien peinte tant que la feuille est repliée.
      await expect.poll(() => partPeinte(page, parTestId('itinerary-detail'))).toBeGreaterThan(0.5)

      await ouvrirOnglet(page, 'sorties')
      // Toute la bande au-dessus de la feuille, au pixel : la fiche n'y
      // laissait que son bord, que cinq points par côté ne verraient pas.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const fiche = document.querySelector('[data-testid="itinerary-detail"]')
            for (let y = 0; y < innerHeight; y++) {
              const p = document.elementFromPoint(innerWidth / 2, y)
              if (p && fiche?.contains(p)) return y
            }
            return fiche ? 'cachée' : 'fermée'
          }),
        )
        .toBe('cachée')

      await page.getByTestId('sheet-handle').click()
      await expect
        .poll(async () => {
          if ((await partPeinte(page, parTestId('itinerary-detail'))) > 0.5) return true
          await page.getByTestId('sheet-handle').click({ timeout: 1_000 }).catch(() => undefined)
          return false
        })
        .toBe(true)

      // Feuille rouverte, retoucher sur la carte le tracé déjà choisi le
      // remontre : cachée, la fiche ne répondait plus à rien. À 320 × 568,
      // le tracé n'a pas de point libre au-dessus de la feuille.
      if (height < 600) return
      await ouvrirOnglet(page, 'sorties')
      await expect(page.getByTestId('itinerary-detail')).toBeHidden()
      await openDetailFromMap(page, 4.502, 45.4)
      await expect
        .poll(() => partPeinte(page, parTestId('itinerary-detail')))
        .toBeGreaterThan(0.5)
    })

    test('un double toucher sur une zone la charge, sans l’annuler', async ({ page }) => {
      await demarrer(page)
      const relacher = await retenirLaReponse(page, '**/api/interpreter', (route) =>
        route.fulfill({ json: pilat }),
      )
      await ouvrirOnglet(page, 'carte')
      const zone = page.getByTestId('zone-pilat')
      await zone.scrollIntoViewIfNeeded()
      const r = await zone.boundingBox()
      if (!r) throw new Error('la zone n’a pas de rectangle')
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
      // Le second temps tombe exactement sur « Annuler » : on l'y envoie, la
      // coïncidence dépendant de la police (CI et poste n'ont pas la même).
      await page.mouse.click(x, y)
      const annuler = page.getByTestId('zone-cancel')
      await expect(annuler).toBeVisible()
      await annuler.dispatchEvent('click', { detail: 2 })
      await expect(annuler).toBeVisible()
      relacher()
      await expect(page.getByTestId('zone-meta')).toContainText('itinéraires', { timeout: 15_000 })
    })

    test('« Annuler » est à l’écran dès que le chargement commence', async ({ page }) => {
      await demarrer(page)
      const relacher = await retenirLaReponse(page, '**/api/interpreter', (route) =>
        route.fulfill({ json: pilat }),
      )
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect.poll(() => partPeinte(page, parTestId('zone-cancel'))).toBeGreaterThan(0.9)
      // Et il annule toujours, d'un seul toucher.
      await page.getByTestId('zone-cancel').click()
      await expect(page.getByTestId('zone-cancel')).toHaveCount(0)
      relacher()
    })
  })
}

test.describe('le plus petit téléphone, zone chargée', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true })

  test('« Ma position » se touche, feuille à mi-hauteur', async ({ page }) => {
    await demarrer(page)
    await chargerLePilat(page)
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'moitie')
    await expect.poll(() => partPeinte(page, parTestId('locate-toggle'))).toBeGreaterThan(0.9)
    await expect.poll(() => partPeinte(page, '.maplibregl-ctrl-zoom-out')).toBeGreaterThan(0.9)
  })
})

/*
  Relevé le 30/12 : la règle qui replie le crédit ne se posait qu'aux
  mouvements de la feuille. ▶ revient en quittant « Sorties », la feuille
  n'ayant pas bougé, et poussait « Ma position » sous le crédit déplié.
*/
for (const gros of [false, true]) {
  test.describe(`téléphone à 390 × 664${gros ? ', gros texte' : ''}`, () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

    test('d’un onglet à l’autre, le crédit ne passe pas sur les commandes', async ({ page }) => {
      await demarrer(page)
      if (gros) await activerLeGrosTexte(page, true)
      await chargerLePilat(page)
      // Feuille repliée, le crédit se déplie : c'est de là qu'on part.
      const feuille = page.getByTestId('sidebar')
      await expect
        .poll(async () => {
          if ((await feuille.getAttribute('data-position')) === 'repliee') return true
          await page.getByTestId('sheet-handle').click()
          return false
        })
        .toBe(true)
      await expect(page.locator('.maplibregl-compact-show')).toHaveCount(1)
      for (const onglet of ['sorties', 'progression', 'reglages'] as const) {
        await ouvrirOnglet(page, onglet)
        for (const id of ['locate-toggle', ...(onglet === 'sorties' ? [] : ['demarrer-rapide'])]) {
          await expect
            .poll(() => partPeinte(page, parTestId(id)), { message: `${id} sous « ${onglet} »` })
            .toBeGreaterThan(0.9)
        }
      }

      // Rouvert au « ⓘ », il se lit : la règle ne le referme pas aussitôt.
      await page.locator('.maplibregl-ctrl-attrib-button').click()
      await expect(page.locator('.maplibregl-compact-show')).toHaveCount(1)
      await page.waitForTimeout(300)
      await expect(page.locator('.maplibregl-compact-show')).toHaveCount(1)
    })
  })
}

test.describe('le plus petit téléphone, en gros texte', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true })

  test('le nom d’un point d’intérêt se lit en entier', async ({ page }) => {
    await demarrer(page)
    await activerLeGrosTexte(page, true)
    await chargerLePilat(page)
    await afficherTousLesReseaux(page)
    await ouvrirLaFicheDuGr7(page, true)
    const noms = page.getByTestId('detail-poi-list').getByRole('button').locator('span:last-child')
    await expect(noms.first()).toBeVisible()
    const coupes = await noms.evaluateAll((tous) =>
      tous.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent),
    )
    expect(coupes).toEqual([])
  })
})

test.describe('la liste des zones en gros texte', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('grandit avec lui (#865)', async ({ page }) => {
    await demarrer(page)
    const hauteur = () => page.getByTestId('zone-liste').evaluate((e) => e.clientHeight)
    const avant = await hauteur()
    await activerLeGrosTexte(page, false)
    await expect.poll(hauteur).toBeGreaterThan(avant * 1.2)
  })
})

test.describe('téléphone couché, disposition du bureau', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true })

  for (const gros of [false, true]) {
    test(`fiche ouverte, les commandes restent sur la carte${gros ? ', en gros texte' : ''}`, async ({ page }) => {
      await demarrer(page)
      if (gros) await activerLeGrosTexte(page, false)
      await chargerLePilat(page)
      for (const commande of [parTestId('locate-toggle'), '.maplibregl-ctrl-zoom-out']) {
        await expect.poll(() => partPeinte(page, commande), { message: commande }).toBeGreaterThan(0.9)
      }
      // La carte d'itinéraire se fait défiler plutôt que de sortir de l'écran,
      // et le crédit ne couvre plus son dernier lien.
      await page
        .getByTestId('itinerary-list')
        .getByRole('button', { name: /GR 7/ })
        .first()
        .click()
      const resume = page.getByTestId('itinerary-card')
      await expect
        .poll(async () => {
          const r = await resume.boundingBox()
          return r ? r.y + r.height : 0
        })
        .toBeLessThanOrEqual(390)
      await resume.evaluate((e) => { e.scrollTop = e.scrollHeight })
      await expect
        .poll(() => partPeinte(page, parTestId('itinerary-card-detail-link')))
        .toBeGreaterThan(0.9)
      await expect
        .poll(() => partPeinte(page, '.maplibregl-ctrl-attrib-button'))
        .toBeGreaterThan(0.9)

      await ouvrirLaFicheDuGr7(page, false)
      for (const commande of ['locate-toggle', 'demarrer-rapide']) {
        await expect
          .poll(
            () =>
              page.evaluate((id) => {
                const c = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
                const p = document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect()
                const f = document.querySelector('[data-testid="itinerary-detail"]')?.getBoundingClientRect()
                if (!c || !p || !f) return 'absent'
                return c.left >= p.right && c.right <= f.left ? 'sur la carte' : `${String(c.left)}-${String(c.right)}`
              }, commande),
            { message: commande },
          )
          .toBe('sur la carte')
      }
    })
  }
})

for (const [nom, viewport] of [
  ['téléphone', { width: 390, height: 844 }],
  ['bureau', { width: 1280, height: 800 }],
] as const) {
  test.describe(`le focus autour de l’exemple, ${nom}`, () => {
    test.use({ viewport })

    test('n’est perdu ni à l’entrée ni à la sortie', async ({ page }) => {
      await mockExternalNetwork(page)
      await mockBoucles(page)
      await page.goto('/')
      const perdu = () => page.evaluate(() => document.activeElement === document.body)

      await page.getByTestId('voir-un-exemple').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('demo-banner')).toBeAttached({ timeout: 15_000 })
      await expect.poll(perdu).toBe(false)

      const quitter = page.getByTestId('demo-quitter')
      await quitter.focus()
      await expect(quitter).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('demo-banner')).toHaveCount(0)
      await expect.poll(perdu).toBe(false)
    })
  })
}
