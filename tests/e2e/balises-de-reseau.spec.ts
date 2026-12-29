import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  balisesPeintes,
  type BalisePeinteALEcran,
  buildGpx,
  mockExternalNetwork,
  pilatInternationalEtInconnu,
} from './helpers.ts'

/**
 * Une balise de réseau peint-elle quelque chose ? (issues #422 et #1095)
 *
 * Cinq feuilles écrivaient chacune sept classes de couleur : `INTERNATIONAL`
 * et `INCONNU` manquaient à deux d'entre elles, et l'étiquette s'y peignait
 * en blanc sur blanc pendant deux mois. Un seul composant les remplace ; on
 * mesure toujours dans chaque panneau, parce que c'est là qu'on regarde.
 *
 * La fixture porte les deux réseaux du défaut : une sonde bien placée devant
 * une donnée trop docile reste verte pour rien.
 */

async function chargerAvecLesDeuxReseauxRares(page: Page): Promise<void> {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture(pilatInternationalEtInconnu())
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
}

/** Chaque balise se voit sur ce qu'il y a derrière, et son nom se lit. */
function aucuneBaliseInvisible(balises: BalisePeinteALEcran[]): void {
  expect(balises.length, 'aucune balise à mesurer : la sonde ne garde rien').toBeGreaterThan(0)
  for (const b of balises) {
    expect(b.largeur, `la balise ${b.reseau} n’a pas de largeur`).toBeGreaterThan(8)
    const visibles = b.aplats.filter((c) => c !== 'none' && c !== b.derriere && c !== 'rgb(255, 255, 255)')
    expect(visibles.length, `la balise ${b.reseau} ne peint rien sur ${b.derriere}`).toBeGreaterThan(0)
    expect(b.nom, `le réseau ${b.reseau} n’est pas nommé`).not.toBe('')
    expect(b.encre, `le nom ${b.reseau} est peint de la couleur du fond`).not.toBe(b.derriere)
  }
}

test('« Prochaine sortie » peint chaque balise de réseau', async ({
  page,
}) => {
  await chargerAvecLesDeuxReseauxRares(page)
  await expect(page.getByTestId('next-outing')).toBeVisible()

  const balises = await balisesPeintes(page, 'next-outing')
  /*
    Les deux réseaux du défaut doivent être là, sinon la mesure ne prouve
    rien. C'est le §1bis : une assertion qui ne peut pas échouer n'en est
    pas une, et une sonde qui mesure zéro balise « passe » sans rien voir.
  */
  expect(balises.map((b) => b.reseau).sort()).toContain('INTERNATIONAL')
  expect(balises.map((b) => b.reseau).sort()).toContain('INCONNU')
  aucuneBaliseInvisible(balises)
})

test('« Objectifs » peint chaque balise de réseau', async ({ page }) => {
  await chargerAvecLesDeuxReseauxRares(page)

  /*
    Un objectif s'épingle depuis la carte de l'itinéraire — c'est là qu'on
    voit ce qu'il reste. On en pose deux, un par réseau, pour que les deux
    balises du défaut soient à l'écran en même temps.
  */
  for (const nom of [/Via Lugdunum/, /Tour du Pilat/]) {
    await page
      .getByTestId('itinerary-list')
      .getByRole('button', { name: nom })
      .first()
      .click()
    await page.getByTestId('itinerary-card-objectif').click()
    await page.getByTestId('itinerary-card-close').click()
  }

  const liste = page.getByTestId('objectifs-list')
  await expect(liste).toBeVisible()

  const balises = await balisesPeintes(page, 'objectifs-list')
  expect(balises.map((b) => b.reseau).sort()).toEqual(['INCONNU', 'INTERNATIONAL'])
  aucuneBaliseInvisible(balises)
})

/**
 * Une trace importée ne change pas la question, mais elle change les
 * propositions : sans elle, « Prochaine sortie » ne classe rien.
 */
test('les balises restent peintes une fois une sortie enregistrée', async ({
  page,
}) => {
  await chargerAvecLesDeuxReseauxRares(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('global-pct')).toBeVisible()

  aucuneBaliseInvisible(await balisesPeintes(page, 'itinerary-list'))
})
