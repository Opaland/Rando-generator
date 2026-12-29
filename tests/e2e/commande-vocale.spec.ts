import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ONGLETS,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Qui commande à la voix dit le mot qu'il lit : le nom accessible doit le
 * contenir (#1110, WCAG 2.5.3).
 *
 * Seuls `aria-label` et `aria-labelledby` peuvent faire diverger les deux :
 * sans eux, le nom est le texte. Le texte d'une case est celui de son
 * `<label>`. Un signe sans lettre — « × », « ? » — ne se dit pas.
 */
async function nomsQuiTaisentLeTexte(page: Page) {
  return page.evaluate(() => {
    const mots = (texte: string) =>
      (texte.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')
    const peint = (el: Element): string => {
      if (el.matches('.sr-only, [aria-hidden="true"], select, textarea')) return ''
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') return ''
      return [...el.childNodes]
        .map((n) =>
          n instanceof Element ? ` ${peint(n)} ` : n.nodeType === Node.TEXT_NODE ? n.textContent : '',
        )
        .join('')
    }
    let vues = 0
    const fautives: { peint: string; nom: string }[] = []
    for (const el of document.querySelectorAll(
      'button, a[href], summary, input, select, textarea, [role="button"]',
    )) {
      if (!(el instanceof HTMLElement) || !el.checkVisibility()) continue
      vues += 1
      const parId = el.getAttribute('aria-labelledby')
      const nom = parId
        ? parId.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
        : el.getAttribute('aria-label')
      if (nom === null) continue
      const etiquette = 'labels' in el ? (el as HTMLInputElement).labels?.[0] : undefined
      const texte = mots(peint(etiquette ?? el))
      if (texte !== '' && !` ${mots(nom)} `.includes(` ${texte} `)) {
        fautives.push({ peint: texte, nom })
      }
    }
    return { vues, fautives }
  })
}

for (const vue of [
  { nom: 'téléphone', width: 390, height: 844, compact: true },
  { nom: 'PC', width: 1280, height: 900, compact: false },
]) {
  test(`le nom de chaque commande contient ce qui est écrit — ${vue.nom}`, async ({ page }) => {
    await page.setViewportSize({ width: vue.width, height: vue.height })
    await mockExternalNetwork(page)
    await mockTilesOk(page)
    await mockElevation(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('itinéraire')
    await afficherTousLesReseaux(page)

    for (const onglet of ONGLETS) {
      await ouvrirOnglet(page, onglet)
      const { vues, fautives } = await nomsQuiTaisentLeTexte(page)
      expect(vues, 'des commandes ont bien été relevées').toBeGreaterThan(5)
      expect.soft(fautives, onglet).toEqual([])
    }
    if (vue.compact) {
      // Le pourcentage est dans le nom, plus seulement à l'écran.
      await expect(page.getByTestId('sheet-handle')).toHaveAccessibleName(
        /% de la zone\s*, (ouvrir|agrandir|réduire) le panneau$/,
      )
    }

    await ouvrirLaFicheDuGr7(page, vue.compact)
    expect.soft((await nomsQuiTaisentLeTexte(page)).fautives, 'fiche').toEqual([])
  })
}
