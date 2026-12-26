import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import {
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Le réseau du Département, compté (#909).
 *
 * L'essai du 26/12 sur de vraies sorties a mesuré que 69 % de la distance
 * marchée dans le Rhône longeait le PDIPR, dessiné et jamais compté. Ce
 * fichier garde, sur l'application construite, que ce qui est marché sur ce
 * réseau est **compté** au tableau de bord et **peint** sur la carte — et
 * que ni l'un ni l'autre ne survit à un changement de zone.
 *
 * La trace n'est pas inventée : c'est le plus long tronçon du jeu embarqué,
 * relu ici même. Un tracé écrit à la main à côté du fichier ne prouverait
 * rien le jour où le Département republie son réseau.
 */
test.use({ viewport: { width: 1280, height: 800 } })

type Ligne = [number, number][]

function longueur(ligne: Ligne): number {
  let total = 0
  for (let i = 1; i < ligne.length; i += 1) {
    const [lon1, lat1] = ligne[i - 1]
    const [lon2, lat2] = ligne[i]
    const dx = (lon2 - lon1) * 111_195 * Math.cos((lat1 * Math.PI) / 180)
    total += Math.hypot(dx, (lat2 - lat1) * 111_195)
  }
  return total
}

/** Le plus long tronçon du PDIPR du Rhône embarqué, et sa longueur en km. */
function plusLongTroncon(): { ligne: Ligne; km: number } {
  const jeu = JSON.parse(readFileSync('public/data/pdipr-rhone.json', 'utf8')) as {
    features: { geometry: { type: string; coordinates: unknown } }[]
  }
  const lignes = jeu.features.flatMap(({ geometry }) =>
    geometry.type === 'LineString'
      ? [geometry.coordinates as Ligne]
      : (geometry.coordinates as Ligne[]),
  )
  const ligne = lignes.reduce((a, b) => (longueur(b) > longueur(a) ? b : a))
  return { ligne, km: longueur(ligne) / 1000 }
}

/** Un point tous les 20 m environ le long du tronçon : une marche, pas trois sommets. */
function gpxLeLongDe(ligne: Ligne): string {
  const points: string[] = []
  for (let i = 1; i < ligne.length; i += 1) {
    const [lon1, lat1] = ligne[i - 1]
    const [lon2, lat2] = ligne[i]
    const pas = Math.max(1, Math.ceil(longueur([ligne[i - 1], ligne[i]]) / 20))
    for (let k = i === 1 ? 0 : 1; k <= pas; k += 1) {
      const lat = lat1 + ((lat2 - lat1) * k) / pas
      const lon = lon1 + ((lon2 - lon1) * k) / pas
      points.push(`<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"></trkpt>`)
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="e2e" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><time>2026-09-16T08:30:00Z</time></metadata>
  <trk><trkseg>${points.join('\n')}</trkseg></trk>
</gpx>`
}

const traitsPeints = (page: Page) =>
  page.evaluate(
    () => (window as { __sentiersFondParcouru?: number }).__sentiersFondParcouru ?? null,
  )

/** Les kilomètres annoncés : « 3,2 km parcourus sur 5 163,9 km · 0,1 % ». */
async function kmAnnonces(page: Page): Promise<number | null> {
  const ligne = page.getByTestId('reseau-du-departement-km')
  if ((await ligne.count()) === 0) return null
  const lu = /^([\d\s.,]+)km parcourus/.exec((await ligne.innerText()).trim())
  return lu ? Number((lu[1]).replace(/\s/g, '').replace(',', '.')) : null
}

test('ce qui est marché sur le réseau du Département est compté et peint', async ({ page }) => {
  const { ligne, km } = plusLongTroncon()
  expect(km).toBeGreaterThan(1)

  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-rhone').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', { timeout: 15_000 })

  // Sans trace : rien à dire, donc rien d'affiché ni de peint.
  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('reseau-du-departement')).toHaveCount(0)
  expect(await traitsPeints(page)).toBe(0)

  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sur-le-reseau-du-departement.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpxLeLongDe(ligne)),
  })

  await ouvrirOnglet(page, 'progression')
  // Le tronçon marché en entier est compté : au moins sa longueur, à 10 %
  // près, et guère plus — ses voisins ne sont crédités qu'à leur contact.
  await expect.poll(() => kmAnnonces(page), { timeout: 20_000 }).toBeGreaterThan(km * 0.9)
  expect(await kmAnnonces(page)).toBeLessThan(km * 1.5 + 0.5)
  await page.getByTestId('reseau-du-departement').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'reseau-du-departement-km')).toBe(true)
  await expect.poll(() => traitsPeints(page), { timeout: 10_000 }).toBeGreaterThan(0)

  // La Loire n'a pas de réseau embarqué : le compte du Rhône ne doit pas y
  // rester. Ici ce n'est qu'un constat d'écran : un changement de zone
  // relance toujours un calcul, et la garde de l'ordre « réseau après les
  // traces » est dans `tests/unit/comptageDuFond.test.ts`.
  await ouvrirOnglet(page, 'carte')
  // Le trait foncé est nommé par la légende tant qu'il est peint.
  await expect.poll(() => estAlEcran(page, 'legende-fond-parcouru')).toBe(true)
  await page.getByTestId('zone-loire').click()
  await expect.poll(() => traitsPeints(page), { timeout: 15_000 }).toBe(0)
  await expect(page.getByTestId('legende-fond-parcouru')).toHaveCount(0)
  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('reseau-du-departement')).toHaveCount(0)
})
