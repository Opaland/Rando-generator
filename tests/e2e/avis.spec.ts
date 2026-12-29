import { test, expect, type Locator } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * #1098 : un avis se reconnaît sans la couleur, à son signe et à son premier
 * mot en gras. `tests/unit/avis.test.ts` tient les tons et les contrastes ;
 * ici, ce qui est **peint** (§1bis).
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

/** Le signe et le mot sont-ils peints en leur centre, et le mot est-il gras ? */
function teteDeLAvis(avis: Locator) {
  return avis.evaluate((element) => {
    const peint = (cible: Element | null) => {
      if (!cible) return false
      const r = cible.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return dessus !== null && (cible.contains(dessus) || dessus.contains(cible)) && element.contains(dessus)
    }
    const signe = element.querySelector('.avis-signe')
    const mot = element.querySelector('.avis-mot')
    return {
      signe: peint(signe),
      largeur: Math.round(signe?.getBoundingClientRect().width ?? 0) >= 16,
      mot: peint(mot),
      gras: mot !== null && Number(getComputedStyle(mot).fontWeight) >= 600,
    }
  })
}

const TETE = { signe: true, largeur: true, mot: true, gras: true }

test('hors connexion, le bandeau tient sur une ligne et dit le reste au toucher', async ({
  page,
  context,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await context.setOffline(true)
  const bandeau = page.getByTestId('offline-banner')
  await expect(bandeau).toBeVisible()
  await expect.poll(() => teteDeLAvis(bandeau)).toEqual(TETE)

  await expect(bandeau).not.toContainText('déjà consultés')
  // Sept lignes auparavant, 170 px. 60 px laisse passer la cible de 44 px du
  // bouton et ses marges, pas une deuxième ligne de texte.
  const hauteur = () => bandeau.evaluate((e) => e.getBoundingClientRect().height)
  await expect.poll(hauteur).toBeLessThan(60)

  await bandeau.getByRole('button', { name: 'Détail' }).tap()
  await expect(bandeau).toContainText('Charger une nouvelle zone demandera du réseau')
  await expect.poll(hauteur).toBeGreaterThan(100)
})

test('une erreur porte son signe et son mot en gras', async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture({ version: 0.6, elements: [] })
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  const erreur = page.getByTestId('zone-error')
  await expect(erreur).toBeVisible({ timeout: 15_000 })
  await erreur.scrollIntoViewIfNeeded()
  await expect.poll(() => teteDeLAvis(erreur)).toEqual(TETE)
})

test('sans zone, l’onglet Progression est un état vide à un seul bouton', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'progression')
  const vide = page.getByTestId('progression-sans-zone')
  await expect(vide.locator('svg')).toHaveCount(1)
  await expect(vide.getByRole('button')).toHaveCount(1)
})
