import { test, expect, devices } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/** Safari n'émet jamais `beforeinstallprompt` : sans cette ligne, rien ne le dit. */
const { userAgent, viewport, hasTouch } = devices['iPhone 13']
test.use({ userAgent, viewport, hasTouch })

test('sur iPhone, le geste d’installation est dit', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await expect(page.getByTestId('installation-ios')).toContainText('Sur l’écran d’accueil')
})
