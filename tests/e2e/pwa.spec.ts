import { test, expect } from '@playwright/test'
import { mockExternalNetwork } from './helpers.ts'

/**
 * La distribution en application installée, jugée par le navigateur lui-même
 * plutôt que par la relecture du manifeste.
 *
 * Ne couvre pas un vrai téléphone : ni l'invite d'Android, ni « Sur l'écran
 * d'accueil » d'iOS ne se jouent ici (CLAUDE.md §10).
 */
test.use({ serviceWorkers: 'allow' })

test.beforeEach(async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
    timeout: 15_000,
  })
})

test('Chrome juge l’application installable, sans erreur de manifeste', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page)
  const manifeste = await cdp.send('Page.getAppManifest')
  expect(manifeste.errors).toEqual([])
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  // Un contexte de test est privé : Chrome le signale, ce n'est pas un défaut.
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([])
})

test('les icônes annoncées existent et ont la taille qu’elles disent', async ({ page }) => {
  const resultat = await page.evaluate(async () => {
    const manifeste = (await (await fetch('manifest.webmanifest')).json()) as {
      id?: string
      scope?: string
      icons: { src: string; sizes: string }[]
    }
    const fausses: string[] = []
    for (const icone of manifeste.icons.filter((i) => i.sizes !== 'any')) {
      const image = new Image()
      image.src = icone.src
      await image.decode()
      if (`${String(image.naturalWidth)}x${String(image.naturalHeight)}` !== icone.sizes) fausses.push(icone.src)
    }
    const pomme = document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') ?? ''
    return { fausses, id: manifeste.id, scope: manifeste.scope, pomme: (await fetch(pomme)).ok && pomme !== '' }
  })
  expect(resultat).toEqual({ fausses: [], id: undefined, scope: './', pomme: true })
})

test('la version servie et ses nouveautés sont précachées', async ({ page }) => {
  const version = await page.evaluate(async () => {
    const copie = await caches.match('./version.json', { ignoreVary: true })
    return copie ? ((await copie.json()) as { version: string; nouveautes: string[] }) : null
  })
  expect(version?.version).toMatch(/^\d+\.\d+\.\d+$/)
  expect(version?.nouveautes.length).toBeGreaterThan(0)
})

/*
  Le SDK de Claude n'est pas dans le précache : son chargement échoue hors
  ligne. `vite:preloadError` partait alors, et le bandeau annonçait une
  version qui n'existe pas. `page.route` ne voit pas ce qu'un service worker
  sert, donc l'échec est provoqué, et le réseau coupé pour la page (le HEAD
  ne passe pas par le service worker).
*/
test('un fichier introuvable hors ligne n’annonce pas de nouvelle version', async ({ page, context }) => {
  const echouer = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('vite:preloadError'))
    })
  await context.setOffline(true)
  const echec = page.waitForEvent('requestfailed', (r) => r.method() === 'HEAD')
  await echouer()
  await echec
  await expect(page.getByTestId('update-banner')).toHaveCount(0)

  await context.setOffline(false)
  await echouer()
  await expect(page.getByTestId('update-banner')).toBeVisible()
})

test.describe('l’installation hors ligne passe après l’essentiel (#1111)', () => {
  test('ni avant la carte, ni pendant qu’une zone arrive', async ({ browser }) => {
    // Une page neuve : le `beforeEach` attend que celle du fichier soit installée.
    const contexte = await browser.newContext({ serviceWorkers: 'allow' })
    const page = await contexte.newPage()
    await mockExternalNetwork(page)
    let carte = () => {}
    let zone = () => {}
    const carteLibre = new Promise<void>((r) => (carte = r))
    const zoneLibre = new Promise<void>((r) => (zone = r))
    await page.route('**/assets/MapView-*.js', async (route) => {
      await carteLibre
      await route.continue()
    })
    await page.route('**/data/zones/pilat.json', async (route) => {
      await zoneLibre
      await route.fulfill({ status: 404 })
    })
    const installations = () =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)

    await page.goto('/', { waitUntil: 'load' })
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-loading')).toBeVisible()
    await page.waitForTimeout(500)
    expect(await installations()).toBe(0)

    carte()
    await expect(page.locator('.maplibregl-map')).toBeAttached()
    await page.waitForTimeout(500)
    expect(await installations()).toBe(0)

    zone()
    await expect.poll(installations, { timeout: 15_000 }).toBe(1)
    await contexte.close()
  })
})
