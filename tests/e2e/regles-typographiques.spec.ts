import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  activerLeGrosTexte,
  clickOnMap,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirOnglet,
  surChaqueOnglet,
} from './helpers.ts'

/**
 * Le plancher typographique — la règle existait, la garde manquait.
 *
 * ## Ce qui a déclenché ce fichier, et ce qu'il faut en retenir
 *
 * J'ai mesuré les tailles de texte sur une fenêtre de 390 px **pilotée à la
 * souris**, et compté soixante-dix textes sous 14 px. J'allais le rapporter
 * comme un défaut, et comme une phrase devenue fausse dans `core/affichage.ts`
 * — « le plancher typographique tient à 14 px en extérieur ».
 *
 * La phrase était vraie. C'est ma mesure qui était fausse : le plancher
 * vivait sous `@media (pointer: coarse)`, et une fenêtre étroite pilotée à
 * la souris n'est pas un téléphone. Depuis #1097 le plus petit palier vaut
 * 14 px partout : il n'y a plus d'exclusion.
 *
 * C'est exactement le piège que CLAUDE.md §1bis consigne, et que j'avais cité
 * une heure plus tôt. Il ne s'est pas refermé sur un test, mais sur une
 * mesure jetable — ce qui est pire, parce qu'une mesure jetable ne passe par
 * aucune revue.
 *
 * ## Ce que ce fichier garde
 *
 * Rien de ce qu'il vérifie n'est cassé aujourd'hui. Il existe parce que la
 * règle n'était tenue que par du CSS que personne ne relit : un palier
 * abaissé dans `index.css` ne faisait rougir aucun test.
 *
 * Le plancher n'est pas inventé : 14 px est celui que l'audit mobile pose
 * pour lire dehors, à bout de bras, parfois derrière des verres polarisés.
 */

const LARGEURS = [
  { nom: 'téléphone', width: 390, height: 844, tactile: true },
  { nom: 'point de rupture', width: 800, height: 900, tactile: true },
  { nom: 'bureau', width: 1280, height: 800, tactile: false },
] as const

/** Le plancher, en pixels : la valeur de `--texte-mention`, écrite ici à part
    pour qu'un jeton abaissé rougisse. */
const PLANCHER = 14

interface TexteMesure {
  quoi: string
  px: number
}

/**
 * Toutes les tailles de texte réellement rendues.
 *
 * On lit la taille sur l'élément qui **porte le texte**, pas sur ses
 * ancêtres : un conteneur en 15 px dont l'enfant est en 11 px doit rendre 11.
 */
async function tropPetits(
  page: Page,
  plancher: number,
): Promise<TexteMesure[]> {
  return page.evaluate(
    ({ plancher: seuil }) => {
      const trouves: { quoi: string; px: number }[] = []
      for (const el of Array.from(document.querySelectorAll('*'))) {
        if (!(el instanceof HTMLElement)) continue
        const texte = Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent ?? '')
          .join('')
          .trim()
        if (texte.length === 0) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const px = Number.parseFloat(getComputedStyle(el).fontSize)
        if (px >= seuil) continue
        trouves.push({
          quoi: `${el.tagName.toLowerCase()}.${el.className.split(' ')[0]} « ${texte.slice(0, 28)} »`,
          px: Math.round(px * 100) / 100,
        })
      }
      return trouves
    },
    { plancher },
  )
}

async function atteindre(
  page: Page,
  compact: boolean,
  grosTexte: boolean,
): Promise<void> {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await mockElevation(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await fermerLeGuide(page)
  if (grosTexte) {
    await activerLeGrosTexte(page, compact)
    // L'onglet filtre sur téléphone : revenir là où se choisit une zone.
    if (compact) await ouvrirOnglet(page, 'carte')
  }
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
}

for (const vue of LARGEURS) {
  for (const grosTexte of [false, true]) {
    test.describe(`plancher typographique — ${vue.nom}${grosTexte ? ', gros texte' : ''}`, () => {
      test.use({
        viewport: { width: vue.width, height: vue.height },
        hasTouch: vue.tactile,
      })

      /**
       * `hasTouch` n'est pas un détail de confort : sans lui, la sonde
       * mesure les paliers de bureau en croyant mesurer ceux du doigt, et
       * rend trente-quatre faux positifs au lieu de zéro. C'est la mesure
       * qui a failli me faire rapporter un défaut inexistant.
       */
      test('aucun texte sous le plancher', async ({
        page,
      }) => {
        await atteindre(page, vue.tactile, grosTexte)
        const petits = new Map<string, number>()
        // L'onglet filtre sur téléphone : n'en regarder qu'un ne garderait
        // qu'un quart de l'application (§6quinquies).
        await surChaqueOnglet(page, async () => {
          for (const t of await tropPetits(page, PLANCHER)) {
            petits.set(t.quoi, t.px)
          }
        })
        expect(
          [...petits.entries()].map(([q, px]) => `${String(px)} px — ${q}`),
          'des textes passent sous 14 px là où l’écran se lit à bout de bras',
        ).toEqual([])
      })
    })
  }
}

/*
  La bulle d'un point d'intérêt n'est à l'écran qu'après un toucher : aucun
  des parcours ci-dessus ne l'ouvre. MapLibre lui donne 12 px d'Helvetica,
  en pixels, que le gros texte n'agrandissait pas.
*/
test('la bulle d’un point d’intérêt se lit à la taille et dans la police du reste', async ({ page }) => {
  await atteindre(page, false, false)
  const bulle = page.locator('.maplibregl-popup-content')
  await expect(async () => {
    await clickOnMap(page, 4.51, 45.4)
    await expect(bulle).toBeVisible({ timeout: 1_000 })
  }).toPass()
  const [taille, police, corps] = await bulle.evaluate((el) => [
    Number.parseFloat(getComputedStyle(el).fontSize),
    getComputedStyle(el).fontFamily,
    getComputedStyle(document.body).fontFamily,
  ])
  expect(taille).toBeGreaterThanOrEqual(PLANCHER)
  expect(police).toBe(corps)
})

/** Vu en capture le 29/12 : « Progressio / n », au passage à 16 px (#1097). */
for (const { width, height, tactile } of [
  { width: 390, height: 844, tactile: true },
  { width: 1280, height: 800, tactile: false },
]) {
  test.describe(`onglets à ${String(width)} px`, () => {
    test.use({ viewport: { width, height }, hasTouch: tactile })

    test('chaque onglet tient sur une ligne', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      const lignes = await page.getByTestId('barre-onglets').evaluate((barre) =>
        [...barre.querySelectorAll('button [class*="libelle"]')].map((el) => {
          const plage = document.createRange()
          plage.selectNodeContents(el)
          const hauts = [...plage.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))
          return { mot: el.textContent, lignes: new Set(hauts).size }
        }),
      )
      expect(lignes.length).toBeGreaterThanOrEqual(4)
      expect(lignes.filter((l) => l.lignes > 1)).toEqual([])
    })
  })
}
