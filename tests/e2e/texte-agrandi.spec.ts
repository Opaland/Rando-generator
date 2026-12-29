import { expect, test, type Page } from '@playwright/test'
import {
  activerLeGrosTexte,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  mockTilesOk,
  ONGLETS,
} from './helpers.ts'

/**
 * #756 (audit du 02/12, A12 et A13) : le texte agrandi **par le navigateur**
 * — distinct du mode gros texte de l'application — rognait la barre
 * d'onglets et poussait les boutons de carte hors de la page (WCAG 1.4.4 et
 * 1.4.10).
 */
async function ouvrir(page: Page, pourCent: number): Promise<void> {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  await page.addStyleTag({ content: `html { font-size: ${String(pourCent)}% }` })
  await fermerLeGuide(page)
}

/** Les libellés d'onglet visibles : leur mot, leur nombre de lignes, leur bas. */
async function libelles(page: Page) {
  return page.getByTestId('barre-onglets').evaluate((barre) =>
    [...barre.querySelectorAll('button')].map((bouton) => {
      const texte = [...bouton.querySelectorAll('span')].filter((s) => {
        const r = s.getBoundingClientRect()
        return r.width > 1 && s.children.length === 0 && /\p{L}/u.test(s.textContent)
      })
      const mot = texte.at(-1)
      const etendue = document.createRange()
      if (mot !== undefined) etendue.selectNodeContents(mot)
      const lignes = new Set(Array.from(etendue.getClientRects()).map((r) => Math.round(r.top)))
      return {
        mot: mot === undefined ? '' : mot.textContent,
        lignes: lignes.size,
        depasse: bouton.scrollHeight - bouton.clientHeight,
        bas: mot === undefined ? Infinity : mot.getBoundingClientRect().bottom,
      }
    }),
  )
}

for (const [largeur, hauteur, pourCent] of [
  [390, 844, 115],
  [390, 844, 150],
  [390, 844, 200],
  [320, 700, 115],
  [320, 700, 150],
  [320, 700, 200],
] as const) {
  test.describe(`texte à ${String(pourCent)} % sur ${String(largeur)} px`, () => {
    test.use({ viewport: { width: largeur, height: hauteur }, hasTouch: true })

    test('aucun onglet n’est rogné ni coupé en plein mot', async ({ page }) => {
      await ouvrir(page, pourCent)
      await expect(async () => {
        for (const onglet of await libelles(page)) {
          expect(onglet.lignes, onglet.mot).toBe(1)
          expect(onglet.depasse, onglet.mot).toBeLessThanOrEqual(0)
          expect(onglet.bas, onglet.mot).toBeLessThanOrEqual(hauteur)
        }
      }).toPass()
      for (const cle of ONGLETS) {
        await expect.poll(() => estAlEcran(page, `onglet-${cle}`)).toBe(true)
      }
    })
  })
}

test.describe('à 320 px, texte à sa taille', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true })

  test('chaque libellé d’onglet tient sur une ligne', async ({ page }) => {
    await ouvrir(page, 100)
    await expect
      .poll(async () => (await libelles(page)).map((o) => `${o.mot}:${String(o.lignes)}`))
      .toEqual(['Carte:1', 'Sorties:1', 'Progression:1', 'Réglages:1'])
  })
})

/** Le nombre de rangées de la barre, et les icônes encore peintes. */
async function disposition(page: Page) {
  return page.getByTestId('barre-onglets').evaluate((barre) => {
    const boutons = [...barre.querySelectorAll('button')]
    return {
      rangees: new Set(boutons.map((b) => Math.round(b.getBoundingClientRect().top))).size,
      icones: boutons.filter((b) => (b.firstElementChild?.getClientRects().length ?? 0) > 0).length,
    }
  })
}

test.describe('la barre à taille ordinaire et en gros texte', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // La règle qui efface les icônes vise la barre : mesurée sur l'onglet, elle
  // les effaçait à toutes les tailles.
  test('à taille ordinaire, les quatre onglets de front avec leurs icônes', async ({ page }) => {
    await ouvrir(page, 100)
    await expect.poll(() => disposition(page)).toEqual({ rangees: 1, icones: 4 })
  })

  test('en gros texte à 320 px, deux rangées sans icônes', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await activerLeGrosTexte(page, true)
    await expect.poll(() => disposition(page)).toEqual({ rangees: 2, icones: 0 })
  })
})

/*
  #746 : en gros texte, « Progression » devenait « Progrès » — un autre mot,
  pour quelqu'un qui apprend les mots. Le même texte se peint dans les deux
  modes, entier.
*/
for (const [largeur, hauteur] of [[320, 640], [360, 740], [390, 844], [430, 932], [1280, 800]] as const) {
  test.describe(`les mots des onglets à ${String(largeur)} px`, () => {
    test.use({ viewport: { width: largeur, height: hauteur }, hasTouch: largeur < 800 })

    test('ne changent pas avec le gros texte', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      const mots = async () => (await libelles(page)).map((o) => `${o.mot}:${String(o.lignes)}`)
      const attendus = ['Carte:1', 'Sorties:1', 'Progression:1', 'Réglages:1']
      await expect.poll(mots).toEqual(attendus)
      await activerLeGrosTexte(page, largeur < 800)
      await expect.poll(mots).toEqual(attendus)
    })
  })
}

test.describe('à 1 280 px, texte à 200 %', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('la page ne déborde pas et les boutons de carte sont entiers', async ({ page }) => {
    await ouvrir(page, 200)
    await expect(async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280)
      for (const id of ['demarrer-rapide', 'locate-toggle']) {
        const cadre = await page.getByTestId(id).boundingBox()
        expect(cadre, id).not.toBeNull()
        expect((cadre?.x ?? 0) + (cadre?.width ?? Infinity), id).toBeLessThanOrEqual(1280)
      }
    }).toPass()
  })
})
