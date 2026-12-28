import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork, mockElevation } from './helpers.ts'

/**
 * Étapes d'un long itinéraire. La fixture Pilat ne contient que des tracés de
 * quelques kilomètres : on sert ici un GR de 60 km, en trois tronçons de
 * 20 km, pour que le découpage ait un sujet.
 */
function grLong(): unknown {
  const membres = [0, 1, 2].map((tronçon) => ({
    type: 'way',
    ref: 900 + tronçon,
    role: '',
    geometry: Array.from({ length: 21 }, (_, i) => ({
      lat: 45.4,
      // ~1 km par point à cette latitude (1° ≈ 78 km en longitude).
      lon: 4.5 + (tronçon * 20 + i) / 78,
    })),
  }))
  return {
    elements: [
      {
        type: 'relation',
        id: 2001,
        tags: {
          type: 'route',
          route: 'hiking',
          network: 'nwn',
          ref: 'GR 400',
          name: 'Grande traversée d’essai',
        },
        members: membres,
      },
    ],
  }
}

test('un long itinéraire se découpe en étapes cadrables sur la carte', async ({
  page,
}) => {
  const overpass = await mockExternalNetwork(page)
  await mockElevation(page)
  overpass.setFixture(grLong())
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('1 itinéraire', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  await page
    .getByTestId('itinerary-list')
    .getByRole('button', { name: /GR 400/ })
    .click()
  await page.getByTestId('itinerary-card-detail-link').click()

  const etapes = page.getByTestId('detail-stages')
  await expect(etapes).toBeVisible()
  await expect(etapes.locator('li')).toHaveCount(3)
  await expect(etapes).toContainText('Étape 1')
  await expect(etapes).toContainText('Étape 3')
  // Le découpage est annoncé comme calculé, pas comme celui d'un topo-guide.
  await expect(page.getByTestId('itinerary-detail')).toContainText(
    /topo-guide/i,
  )

  // Cliquer une étape cadre la carte dessus.
  await etapes.getByRole('button').nth(2).click()
  await expect(etapes).toBeVisible()
})

/** Le même GR, mais nord-sud : une étape a alors une hauteur à cacher. */
function grNordSud(): unknown {
  const fixture = grLong() as {
    elements: { members: { geometry: { lat: number; lon: number }[] }[] }[]
  }
  for (const membre of fixture.elements[0]?.members ?? []) {
    membre.geometry = membre.geometry.map((p) => ({
      lon: 4.5,
      // ~1 km par point : 1° ≈ 111 km en latitude.
      lat: 45.4 + ((p.lon - 4.5) * 78) / 111,
    }))
  }
  return fixture
}

test.describe('au téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  /*
    Revue de fin de passage du 21/12 : le cadrage d'une étape réservait la
    marge du panneau latéral, pas celle de la fiche, qui est ce qui recouvre
    le bas de la carte quand on touche une étape. L'étape se cadrait sous la
    fiche.
  */
  test('l’étape cadrée n’est pas sous la fiche', async ({ page }) => {
    const overpass = await mockExternalNetwork(page)
    await mockElevation(page)
    overpass.setFixture(grNordSud())
    await page.goto('/')
    await page.getByTestId('onboarding-fermer').click()
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('1 itinéraire', {
      timeout: 15_000,
    })
    await afficherTousLesReseaux(page)
    await page.getByTestId('onglet-progression').click()
    await page
      .getByTestId('itinerary-list')
      .getByRole('button', { name: /GR 400/ })
      .click()
    await page.getByTestId('itinerary-card-detail-link').click()
    const etapes = page.getByTestId('detail-stages')
    await etapes.scrollIntoViewIfNeeded()
    // Une seule ligne ne descend pas jusqu'au bord commun ; une vraie zone en
    // a deux ou trois.
    await page.getByTestId('map-legend').evaluate((e: HTMLElement) => {
      e.append(Object.assign(document.createElement('div'), { textContent: 'Une ligne de plus' }))
    })
    await etapes.getByRole('button').nth(2).click()

    // Étape 3 : de 40 à 60 km vers le nord, à 4,5° E.
    const sud = 45.4 + 40 / 111
    const nord = 45.4 + 60 / 111
    await expect
      .poll(
        () =>
          page.evaluate(
            ({ sud, nord }) => {
              const map = (
                window as unknown as {
                  __sentiersMap?: {
                    isMoving: () => boolean
                    project: (p: [number, number]) => { x: number; y: number }
                    getContainer: () => HTMLElement
                  }
                }
              ).__sentiersMap
              if (!map || map.isMoving()) return 'en vol'
              const carte = map.getContainer().getBoundingClientRect()
              const fiche = document
                .querySelector('[data-testid="itinerary-detail"]')
                ?.getBoundingClientRect()
              const haut = fiche ? Math.min(fiche.top, carte.bottom) : carte.bottom
              const yNord = carte.top + map.project([4.5, nord]).y
              const ySud = carte.top + map.project([4.5, sud]).y
              // Cadrée : entière au-dessus de la fiche, qu'on regarde à ce
              // moment-là, et serrée — au moins la moitié de la place libre,
              // sans quoi la vue d'avant passerait pour un cadrage (§1).
              // Libre commence sous la légende, qui cachait le nord (#1033).
              const legende = document
                .querySelector('[data-testid="map-legend"]')
                ?.getBoundingClientRect()
              if (!legende) return 'pas de légende'
              const libre = haut - legende.bottom
              const entiere = yNord > legende.bottom && ySud < haut
              const serree = ySud - yNord > libre / 2
              return entiere && serree
                ? 'au-dessus de la fiche'
                : `étape de y=${String(Math.round(yNord))} à ${String(Math.round(ySud))}, fiche à ${String(Math.round(haut))}`
            },
            { sud, nord },
          ),
        { timeout: 10_000 },
      )
      .toBe('au-dessus de la fiche')
  })
})
