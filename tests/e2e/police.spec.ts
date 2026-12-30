import { expect, test } from '@playwright/test'

/**
 * Les tests d'écran mesurent des textes : ils ne valent que si la police est
 * la même ici et en CI (voir `playwright.config.ts`). La question se pose à
 * Chromium, sur les glyphes peints — `getComputedStyle` répondrait
 * « system-ui » dans les deux cas.
 */
test('le texte est peint dans la police de la CI', async ({ page }) => {
  test.skip(process.platform !== 'linux', 'la police système y est une autre')
  await page.setContent('<p style="font-family: system-ui">Sentiers</p>')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument')
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'p' })
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
  expect(fonts.map((f) => f.familyName)).toEqual(['DejaVu Sans'])
})
