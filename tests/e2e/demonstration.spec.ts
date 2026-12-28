import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, buildGpx, estAlEcran, mockBoucles, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'
import type { Page } from '@playwright/test'

/**
 * Issue #172 — montrer le résultat avant de demander l'effort.
 *
 * La démonstration ne vaut que si elle ne ment pas : chiffres calculés pour
 * de vrai, données réelles pour les itinéraires, et surtout aucune trace
 * laissée dans la base de l'utilisateur.
 */

test('« Voir un exemple » remplit le tableau de bord sans rien demander', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')

  await page.getByTestId('voir-un-exemple').click()

  // Un vrai pourcentage, ni 0 % ni 100 % : une progression en cours.
  // Le chiffre est animé depuis zéro (useCountUp) : on attend sa valeur
  // d'arrivée au lieu de la lire au vol, sans quoi on mesure l'animation.
  const pct = page.getByTestId('global-pct')
  await expect(pct).toBeVisible({ timeout: 10_000 })
  await expect
    .poll(async () => (await pct.textContent()) ?? '', { timeout: 10_000 })
    .not.toBe('0 %')
  expect(await pct.textContent()).not.toBe('100 %')
  // Et le zéro explicatif a cédé la place aux vrais chiffres.
  await expect(page.getByTestId('global-vide')).toHaveCount(0)

  // Et elle s'annonce comme une démonstration.
  await expect(page.getByTestId('demo-banner')).toContainText('fictives')
  await expect(page.getByTestId('tracks-list')).toContainText('Démonstration')
})

test('la démonstration ne laisse rien après un rechargement', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  // Le contrôle qui compte : rien n'a été écrit en base.
  await page.reload()
  await expect(page.getByTestId('onboarding')).toBeVisible()
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
})

test('quitter la démonstration rend l’application à son état réel', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  await page.getByTestId('demo-quitter').click()
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
  await expect(page.getByTestId('onboarding')).toBeVisible()
})

test('un vrai import chasse la démonstration sans se mêler à elle', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'ma-sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })

  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
  const liste = page.getByTestId('tracks-list')
  await expect(liste).toContainText('ma-sortie.gpx')
  await expect(liste).not.toContainText('Démonstration')

  // Et c'est bien la vraie sortie qui a été enregistrée, elle seule.
  await page.reload()
  await expect(page.getByTestId('tracks-list')).toContainText('ma-sortie.gpx')
  await expect(page.getByTestId('tracks-list')).not.toContainText(
    'Démonstration',
  )
})

test('un zéro explique d’où il vient', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  // Zone chargée, aucune sortie : le chiffre nu se lisait comme une panne.
  await expect(page.getByTestId('global-pct')).toHaveText('0 %')
  await expect(page.getByTestId('global-vide')).toContainText(
    'Aucune sortie importée',
  )
  await expect(page.getByTestId('global-vide')).toContainText('à découvrir')
  await expect(page.getByTestId('global-km')).toHaveCount(0)
})

test('la proposition d’installation n’apparaît que si le navigateur la propose', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  // Chromium en test n'émet pas l'événement : rien ne doit s'afficher, et
  // surtout pas un mode d'emploi inventé.
  await expect(page.getByTestId('installer')).toHaveCount(0)

  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & {
      prompt?: () => Promise<void>
    }
    event.prompt = () => Promise.resolve()
    window.dispatchEvent(event)
  })
  await expect(page.getByTestId('installer')).toBeVisible()

  // Un seul clic utile : l'invite ne sert qu'une fois.
  await page.getByTestId('installer').click()
  await expect(page.getByTestId('installer')).toHaveCount(0)
})

test('un événement d’installation sans méthode n’affiche pas de bouton', async ({
  page,
}) => {
  // L'événement n'est pas standardisé : un bouton qui échouerait au clic
  // serait pire que pas de bouton (revue du sprint 2).
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeinstallprompt'))
  })
  await expect(page.getByTestId('installer')).toHaveCount(0)
})

/**
 * Issue #506 — trois issues distinctes, trois messages distincts.
 *
 * Retour terrain de Cédric, 04/09 : « j'ai eu une pop-up pour l'installer
 * mais je n'ai rien installé sur mon téléphone ». Les trois cas ci-dessous
 * — accepté, refusé, échoué après acceptation — étaient rigoureusement
 * indiscernables avant #506 : le bouton disparaissait dans les trois cas,
 * sans jamais lire `userChoice`.
 */
async function emettreInvite(
  page: Page,
  outcome: 'accepted' | 'dismissed',
  promptEchoue = false,
): Promise<void> {
  await page.evaluate(
    ({ outcome, promptEchoue }) => {
      const event = new Event('beforeinstallprompt') as Event & {
        prompt?: () => Promise<void>
        userChoice?: Promise<{ outcome: string }>
      }
      event.prompt = promptEchoue
        ? () => Promise.reject(new Error('boom'))
        : () => Promise.resolve()
      event.userChoice = Promise.resolve({ outcome })
      window.dispatchEvent(event)
    },
    { outcome, promptEchoue },
  )
}

test('un choix accepté confirme l’installation', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await emettreInvite(page, 'accepted')
  await page.getByTestId('installer').click()

  await expect(page.getByTestId('installer')).toHaveCount(0)
  await expect(page.getByTestId('installation-confirmee')).toContainText(
    'installée',
  )
})

test('un choix refusé le dit, sans se lire comme une panne', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await emettreInvite(page, 'dismissed')
  await page.getByTestId('installer').click()

  const refus = page.getByTestId('installation-refusee')
  await expect(refus).toContainText('annulée')
  // `role="status"`, pas `role="alert"` : un refus est un choix, pas une
  // panne — la distinction visuelle existe pour la même raison.
  await expect(refus).toHaveAttribute('role', 'status')
})

test('un prompt() qui échoue après acceptation le dit comme un échec', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await emettreInvite(page, 'accepted', true)
  await page.getByTestId('installer').click()

  const echec = page.getByTestId('installation-echec')
  await expect(echec).toContainText('échoué')
  await expect(echec).toHaveAttribute('role', 'alert')
})

test('sans userChoice, le bouton disparaît sans message inventé', async ({
  page,
}) => {
  // Repli du navigateur qui ne porte pas `userChoice` : on ne peut rien
  // affirmer sur l'issue, et un message inventé serait pire qu'aucun
  // message (même principe que l'événement sans `prompt`, ci-dessus).
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & {
      prompt?: () => Promise<void>
    }
    event.prompt = () => Promise.resolve()
    window.dispatchEvent(event)
  })
  await page.getByTestId('installer').click()

  await expect(page.getByTestId('installer')).toHaveCount(0)
  await expect(page.getByTestId('installation-confirmee')).toHaveCount(0)
  await expect(page.getByTestId('installation-refusee')).toHaveCount(0)
  await expect(page.getByTestId('installation-echec')).toHaveCount(0)
})

/**
 * Revue adverse du sprint 1 (#578) : quitter la démonstration change la clé
 * de zone sans toucher aux itinéraires. Un cadrage qui repartait sur la clé
 * renvoyait la carte sur l'ensemble des boucles, au milieu de ce que
 * l'utilisateur regardait — mesuré z 16 → z 11,6 à l'import d'un GPX.
 *
 * Depuis #743, un import **cadre la trace importée** (audit du 02/12, U7) :
 * la carte bouge, et c'est voulu. Ce que ce test garde n'a pas changé — la
 * carte ne repart pas sur les boucles de la démonstration. Il l'asserte
 * maintenant directement : la vue, immobile, contient la trace importée et
 * s'y serre, ce qu'une vue des boucles (à 30 km de là) ne fait pas.
 */
test('importer pendant la démonstration ne recadre pas la carte sur ses boucles', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  const zoom = () =>
    page.evaluate(() => {
      const map = (
        window as unknown as {
          __sentiersMap?: {
            isMoving: () => boolean
            getZoom: () => number
            jumpTo: (o: { center: [number, number]; zoom: number }) => void
          }
        }
      ).__sentiersMap
      if (!map || map.isMoving()) return null
      return map.getZoom()
    })
  // La démonstration a fini de se cadrer avant qu'on zoome soi-même.
  await expect.poll(zoom, { timeout: 10_000 }).not.toBeNull()
  await page.evaluate(() => {
    ;(
      window as unknown as {
        __sentiersMap?: {
          jumpTo: (o: { center: [number, number]; zoom: number }) => void
        }
      }
    ).__sentiersMap?.jumpTo({ center: [4.81, 45.74], zoom: 16 })
  })
  await expect.poll(zoom).toBeCloseTo(16, 1)

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'ma-sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)

  // Un recadrage sur les boucles partirait au rendu qui suit la sortie de la
  // démonstration et durerait 400 ms : une seconde laisse le temps de le
  // voir partir. C'est une borne, pas une preuve qu'aucun mouvement
  // n'arrivera jamais (§6ter).
  await page.waitForTimeout(1_000)
  const vue = () =>
    page.evaluate(() => {
      const map = (
        window as unknown as {
          __sentiersMap?: {
            isMoving: () => boolean
            getBounds: () => {
              getWest: () => number
              getSouth: () => number
              getEast: () => number
              getNorth: () => number
            }
          }
        }
      ).__sentiersMap
      if (!map || map.isMoving()) return 'en vol'
      const b = map.getBounds()
      // `buildGpx(15)` : de 4,5° à 4,53° E, à 45,4° N (plus 15 m).
      const contient =
        b.getWest() <= 4.5 &&
        b.getEast() >= 4.53 &&
        b.getSouth() <= 45.4 &&
        b.getNorth() >= 45.4
      const serre = b.getEast() - b.getWest() < 0.2
      return contient && serre ? 'sur la trace' : 'ailleurs'
    })
  await expect.poll(vue, { timeout: 10_000 }).toBe('sur la trace')
})

/**
 * Issue #615 — un geste réel pendant la démonstration l'éteignait en
 * silence : les sorties fictives partaient, le bandeau s'effaçait, et rien
 * ne disait pourquoi. Le geste choisi ici est le chargement d'une zone, l'un
 * des chemins de la garde `sortirDeLaDemonstration` ; les autres sont
 * éprouvés par `sortieQuitteLaDemonstration.test.ts`.
 */
test('sortir de la démonstration par un geste réel le dit, et l’avis se referme', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })

  // Peint, et non seulement présent (§1bis).
  await expect.poll(() => estAlEcran(page, 'demo-terminee')).toBe(true)
  await expect(page.getByTestId('demo-terminee')).toContainText('sorties fictives sont retirées')
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)

  await page.getByTestId('demo-terminee').getByRole('button', { name: 'Compris' }).click()
  await expect(page.getByTestId('demo-terminee')).toHaveCount(0)
})

test.describe('au téléphone (#657)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('« Démonstration terminée » se voit, même quand le geste a fait défiler la feuille', async ({
    page,
  }) => {
    /*
      Mesuré le 03/11 : la feuille restait à mi-hauteur, mais le geste sur
      la zone avait défilé son contenu de 283 px. L'avis, posé en tête de
      feuille, était monté et rogné : `elementFromPoint` à son centre tombait
      sur la carte. Il est ramené dans le champ comme les autres alertes.
    */
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toHaveCount(1, { timeout: 10_000 })

    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('demo-terminee')).toHaveCount(1)
    // Peint, et non seulement présent ; dans un poll, le défilement est animé
    // (§1bis).
    await expect.poll(() => estAlEcran(page, 'demo-terminee')).toBe(true)
    /*
      #739 (audit du 02/12, U1) : le centre du bandeau tombait sur
      « Compris », peint — mais le texte, lui, était sous l'en-tête collant
      de la feuille : `scrollIntoView({ block: 'nearest' })` alignait
      l'avis sur le haut du défileur, sans compter la poignée collante. Le
      test ci-dessus passait pour une autre raison que la sienne. On mesure
      donc **la phrase**.
    */
    await expect.poll(() => estAlEcran(page, 'demo-terminee-texte')).toBe(true)
  })
})

/*
  #658 — le bouton disparaît avec l'avis qui le porte, et le focus
  retombait sur `BODY` : au clavier, on repartait du haut de la page
  (WCAG 2.4.3). Mesuré le 03/11 : `BODY` après Entrée sur « Compris ».
  Il va maintenant à ce qui suit l'avis — la section « Zone ».
*/
async function focusApres(page: Page): Promise<string> {
  return page.evaluate(() => {
    const a = document.activeElement
    if (!a || a === document.body) return 'BODY'
    // Le plus proche porteur d'un nom : le `summary` d'une section n'en a
    // pas, sa section si (relecture du 03/11 : « pas BODY » laissait passer
    // n'importe quelle cible).
    return a.closest('[data-testid]')?.getAttribute('data-testid') ?? a.tagName
  })
}

test('au clavier, « Compris » laisse le focus sur la suite, pas sur BODY (#658)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })
  await page.getByTestId('zone-pilat').click()
  const compris = page.getByTestId('demo-terminee').getByRole('button', { name: 'Compris' })
  await compris.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('demo-terminee')).toHaveCount(0)
  await expect.poll(() => focusApres(page)).toBe('zone-section')
})

test('au clavier, « Quitter la démonstration » laisse le focus sur la suite, pas sur BODY (#658)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })
  await page.getByTestId('demo-quitter').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
  await expect.poll(() => focusApres(page)).toBe('zone-section')
})

test.describe('en disposition compacte (#658)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('onglet « Progression », « Quitter » ne laisse pas le focus sur BODY', async ({ page }) => {
    /*
      Relecture adverse du 03/11 : la suite de l'avis y est le tableau de
      bord, que « Quitter » démonte avec les boucles. Le focus repéré
      tombait sur un nœud détaché, et restait sur BODY.
    */
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toHaveCount(1, { timeout: 10_000 })
    await ouvrirOnglet(page, 'progression')
    await page.getByTestId('demo-quitter').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('demo-banner')).toHaveCount(0)
    await expect.poll(() => focusApres(page)).not.toBe('BODY')
  })
})

/**
 * La garde de #578 sur un chemin qui ne cadre rien.
 *
 * Depuis #743, l'import cadre la trace importée : ce cadrage passe **après**
 * un éventuel recadrage sur les boucles, et le masquait. Vérifié en
 * réinjectant le défaut de #578 (la clé de zone dans les dépendances du
 * cadrage) : le test d'import ci-dessus restait vert. Déclarer un parcours
 * quitte aussi la démonstration, sans rien cadrer : c'est là que la garde
 * voit encore quelque chose (§1).
 */
test('déclarer un parcours pendant la démonstration ne recadre pas la carte', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  await afficherTousLesReseaux(page)
  await page
    .getByTestId('itinerary-list')
    .getByRole('button', { name: /Boucle 4/ })
    .click()
  await page.getByTestId('itinerary-card-detail-link').click()
  await expect(page.getByTestId('declare-ouvrir')).toBeVisible()

  const zoom = () =>
    page.evaluate(() => {
      const map = (
        window as unknown as {
          __sentiersMap?: { isMoving: () => boolean; getZoom: () => number }
        }
      ).__sentiersMap
      if (!map || map.isMoving()) return null
      return map.getZoom()
    })
  // La fiche a fini de se cadrer avant qu'on zoome soi-même.
  await expect.poll(zoom, { timeout: 10_000 }).not.toBeNull()
  await page.evaluate(() => {
    ;(
      window as unknown as {
        __sentiersMap?: {
          jumpTo: (o: { center: [number, number]; zoom: number }) => void
        }
      }
    ).__sentiersMap?.jumpTo({ center: [4.81, 45.74], zoom: 16 })
  })
  await expect.poll(zoom).toBeCloseTo(16, 1)

  await page.getByTestId('declare-ouvrir').click()
  await page.getByTestId('declare-valider').click()
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)

  // Même borne que pour l'import : un recadrage partirait au rendu suivant
  // et durerait 400 ms (§6ter).
  await page.waitForTimeout(1_000)
  await expect.poll(zoom).not.toBeNull()
  expect(await zoom()).toBeCloseTo(16, 1)
})

/**
 * #1025 — l'exemple est la vitrine : le bandeau y prenait 153 px sur les 345
 * que montre la feuille, et la barre d'onglets coupait le chiffre principal.
 */
test.describe('au téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('le chiffre principal est entier sans défiler, sous le bandeau', async ({
    page,
  }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await page.getByTestId('voir-un-exemple').click()
    await ouvrirOnglet(page, 'progression')
    const chiffre = page.getByTestId('global-pct')
    await expect(chiffre).toBeVisible({ timeout: 10_000 })
    // La feuille met 0,2 s à prendre sa hauteur (§1bis).
    await expect
      .poll(async () => {
        const boite = await chiffre.boundingBox()
        const barre = await page.getByTestId('onglet-progression').boundingBox()
        return boite && barre ? barre.y - (boite.y + boite.height) : -1
      })
      .toBeGreaterThanOrEqual(0)
    await expect.poll(() => estAlEcran(page, 'demo-quitter')).toBe(true)
    await expect(page.getByTestId('demo-banner')).toContainText('fictives')
  })
})
