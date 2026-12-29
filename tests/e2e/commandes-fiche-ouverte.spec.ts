import { test, expect, type Page } from '@playwright/test'
import {
  activerLeGrosTexte,
  afficherTousLesReseaux,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Issue #584 — au téléphone, fiche ouverte, la carte n'a plus qu'une bande :
 * le zoom part du haut, ▶ « Démarrer une sortie » part du haut de la fiche,
 * et les deux piles se rencontraient. Mesuré le 22/10 : à 390 × 844 en gros
 * texte, le centre du « − » était peint par ▶ ; à 360 × 640, idem, et la
 * boussole par « Ma position ».
 *
 * Tranché par Cédric le 22/10 : fiche ouverte, ▶ s'efface. On y lit un
 * itinéraire ; le départ rapide revient dès qu'on referme la fiche.
 *
 * Ce que ça ne réglait pas, mesuré le même jour : à 360 × 640 la bande de
 * carte au-dessus de la fiche fait 260 px (130 en gros texte), et le zoom
 * seul en prend 132. La boussole y restait sous « Ma position » ; le
 * 27/10, à 390 × 844 en gros texte aussi, sous les polices Linux de ce
 * conteneur (259-303 px) alors que la CI la peignait.
 *
 * Tranché par Cédric le 27/10 : fiche ouverte, la boussole s'efface comme
 * ▶, et revient avec la carte. Le « − » à 360 × 640 dépendait encore de la
 * hauteur de l'en-tête — peint sous Windows, recouvert en CI (151-195 px
 * sous « Ma position »).
 *
 * Tranché le 03/11 (#584) : fiche ouverte, « Ma position » passe dans le
 * coin bas gauche. Le zoom a sa colonne à lui, et le « − » s'affirme
 * désormais à 360 × 640 comme à 320 × 480.
 */
/**
 * « ok », ou ce qui est peint à la place : un simple booléen disait
 * « faux » en CI sans dire quoi recouvrait la commande (22/10).
 */
async function peintsParEuxMemes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const peint = (sel: string) => {
      const e = document.querySelector(sel)
      if (!e) return 'absent'
      const r = e.getBoundingClientRect()
      if (r.width === 0) return 'sans taille'
      const p = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      if (p !== null && e.contains(p)) return 'ok'
      const temoin =
        p?.closest('[data-testid]')?.getAttribute('data-testid') ??
        p?.className.toString() ??
        'rien'
      return `sous ${temoin} (${String(Math.round(r.top))}-${String(Math.round(r.bottom))} px)`
    }
    return {
      zoomIn: peint('.maplibregl-ctrl-zoom-in'),
      zoomOut: peint('.maplibregl-ctrl-zoom-out'),
      // Fiche ouverte au téléphone, effacée et non recouverte : `display:
      // none` rend une boîte vide, que `peint` dit « sans taille ».
      boussole: peint('.maplibregl-ctrl-compass'),
      maPosition: peint('[data-testid="locate-toggle"]'),
    }
  })
}

for (const vue of [
  {
    nom: '390 × 844, gros texte',
    largeur: 390,
    hauteur: 844,
    gros: true,
    attendu: { zoomIn: 'ok', zoomOut: 'ok', boussole: 'sans taille', maPosition: 'ok' },
  },
  {
    // #584 : sous « Ma position » tant que la phrase de l'en-tête montait à
    // six lignes (« + » 18 %, « − » 56 % de leur surface peinte, 31/10).
    nom: '360 × 640, gros texte',
    largeur: 360,
    hauteur: 640,
    gros: true,
    attendu: { zoomIn: 'ok', zoomOut: 'ok', boussole: 'sans taille', maPosition: 'ok' },
  },
  {
    nom: '360 × 640',
    largeur: 360,
    hauteur: 640,
    gros: false,
    // Le « − » aussi depuis le 03/11 : « Ma position » a quitté sa colonne.
    attendu: { zoomIn: 'ok', zoomOut: 'ok', boussole: 'sans taille', maPosition: 'ok' },
  },
  {
    // #584, le dernier cas mesuré : 180 px de carte au-dessus de la fiche.
    nom: '320 × 480',
    largeur: 320,
    hauteur: 480,
    gros: false,
    attendu: { zoomIn: 'ok', zoomOut: 'ok', boussole: 'sans taille', maPosition: 'ok' },
  },
]) {
  test.describe(`fiche ouverte au doigt — ${vue.nom}`, () => {
    test.use({
      viewport: { width: vue.largeur, height: vue.hauteur },
      hasTouch: true,
      isMobile: true,
    })

    test('le zoom reste entier, et ▶ comme la boussole reviennent à la fermeture de la fiche', async ({
      page,
    }) => {
      await mockExternalNetwork(page)
      await mockElevation(page)
      await page.goto('/')
      await fermerLeGuide(page)
      if (vue.gros) await activerLeGrosTexte(page, true)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
      await afficherTousLesReseaux(page)
      await ouvrirLaFicheDuGr7(page, true)

      await expect
        .poll(() => peintsParEuxMemes(page), { timeout: 10_000 })
        .toMatchObject(vue.attendu)
      await expect(page.getByTestId('demarrer-rapide')).toHaveCount(0)

      // Le départ rapide n'a pas disparu : il revient avec la carte.
      await page.getByTestId('itinerary-detail-close').click()
      await ouvrirOnglet(page, 'carte')
      await expect(page.getByTestId('demarrer-rapide')).toBeVisible()
      /*
        La boussole aussi : elle retrouve une taille. Pas « peinte par
        elle-même » : à 360 × 640 en CI, fiche fermée, la carte d'itinéraire
        la recouvre (195-239 px, 27/10) — un recouvrement antérieur à ce
        correctif, relevé sur #584, que ce test n'a pas à garder.
      */
      await expect
        .poll(async () => (await peintsParEuxMemes(page)).boussole)
        // « ok » ou « sous … » : affichée. Ni « sans taille », ni « absent ».
        .toMatch(/^(ok|sous )/)
    })
  })
}

test.describe('au téléphone, 360 × 640', () => {
  test.use({
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    isMobile: true,
  })

  test('la promesse quitte l’en-tête, et ouvrir la fiche remet la carte au nord', async ({
    page,
  }) => {
    await mockExternalNetwork(page)
    await mockElevation(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await expect(page.getByTestId('en-tete').getByText(/Aucune de vos sorties/)).toBeHidden()
    await expect(page.getByTestId('about-open')).toBeVisible()

    await ouvrirOnglet(page, 'carte')
    await page.getByTestId('zone-pilat').click()
    await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
    await afficherTousLesReseaux(page)

    const cap = () =>
      page.evaluate(
        () =>
          (window as unknown as { __sentiersMap: { getBearing(): number } }).__sentiersMap.getBearing(),
      )
    await page.waitForFunction(() => '__sentiersMap' in window)
    await page.evaluate(() => {
      ;(
        window as unknown as { __sentiersMap: { jumpTo(o: { bearing: number }): void } }
      ).__sentiersMap.jumpTo({ bearing: 45 })
    })
    expect(await cap()).toBe(45)

    await ouvrirLaFicheDuGr7(page, true)
    await expect.poll(cap, { timeout: 10_000 }).toBeCloseTo(0, 3)
  })
})
