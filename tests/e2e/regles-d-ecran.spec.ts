import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  activerLeGrosTexte,
  activerLeModeSimple,
  fermerLeGuide,
  ouvrirOnglet,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ONGLETS,
  estAlEcran,
  grEnTroncons,
  pilatTroisGr,
} from './helpers.ts'

/**
 * Les règles d'écran — l'audit devenu suite, plutôt que document.
 *
 * ## Pourquoi ce fichier existe
 *
 * Le 24/08, Cédric a vu en trois secondes deux défauts que j'aurais dû voir
 * depuis longtemps : un profil altimétrique écrasé de trente pour cent, et
 * une fiche dont le quart bas était peint par la poignée et les onglets.
 * Aucun des deux n'était subtil. Aucun des deux n'avait de test — parce que
 * chaque test existant vérifiait *une chose voulue à un endroit*, et que
 * personne ne posait la question générale.
 *
 * Un document d'audit aurait listé ces deux-là et vieilli. Ce fichier pose
 * les **questions** à la place, et les repose à chaque exécution, sur toutes
 * les surfaces et à toutes les largeurs. C'est la différence entre avoir
 * regardé et pouvoir regarder.
 *
 * ## Les cinq questions
 *
 * 1. **Qu'est-ce qui est peint par-dessus quoi ?** Un panneau recouvert garde
 *    un rectangle parfaitement valide : `toBeVisible` dit oui, et le contenu
 *    est pourtant inatteignable (CLAUDE.md §1bis).
 * 2. **Qu'est-ce qui est écrasé ?** Un dessin vectoriel rendu à un autre
 *    rapport que celui où il a été composé ment sur ce qu'il montre.
 * 3. **Qu'est-ce qui déborde sans le dire ?** Les navigateurs ne dessinent
 *    plus de barre permanente : un texte coupé au ras du bord se lit comme un
 *    texte fini.
 * 4. **Qu'est-ce qu'on ne peut pas toucher ?** Quarante-quatre pixels, plancher
 *    de l'audit mobile.
 * 5. **Qu'est-ce qui sort du cadre ?** Un débordement horizontal de la page
 *    entière est toujours un défaut, jamais une intention.
 *
 * ## Ce que ce fichier n'est pas
 *
 * Il ne juge pas le goût. Il ne dit pas si une couleur est jolie ni si un
 * texte est clair — ces choses-là se décident, elles ne se mesurent pas, et
 * les prétendre mesurables serait le genre de faux confort que CLAUDE.md §2
 * interdit. Il ne garde que ce qui a une réponse en chiffres.
 */

/**
 * Trois écrans, et **le geste qui va avec**.
 *
 * `hasTouch` n'est pas un détail de confort : le plancher des cibles est posé
 * sous `@media (pointer: coarse)`, et une fenêtre de 390 px pilotée à la
 * souris n'est pas un téléphone. Sans cette émulation, la suite mesurait le
 * plancher de bureau en croyant mesurer celui du doigt — un test qui répond
 * à une autre question que celle qu'on croit poser (CLAUDE.md §1bis).
 *
 * Trouvé en corrigeant : les hauteurs restaient à 32 px après un correctif
 * qui les portait à 44, et c'était le test qui avait tort.
 */
/**
 * Ce qui se touche : la liste que la question 4 mesure, et dont
 * `commandesRecouvertesDans` éprouve les recouvrements.
 *
 * Une seule fois, et nommée : `npm run listes` la compare aux genres que
 * `src/index.css` plancherise (§4ter). Une seconde liste, écrite à la main
 * pour #554, avait déjà oublié `summary` et `[role="button"]`.
 */
const CIBLES_TACTILES =
  'button, a[href], summary, [role="button"], select, textarea, input'

const LARGEURS = [
  { nom: 'téléphone', width: 390, height: 844, tactile: true },
  { nom: 'point de rupture', width: 800, height: 900, tactile: true },
  /*
    La tablette en paysage (issue #363).

    Les trois autres largeurs mesuraient **de part et d'autre** du seuil des
    onglets sans jamais s'en approcher, et surtout : c'est la seule
    combinaison « large **et** tactile » du lot.

    | largeur | tactile | disposition |
    |---|---|---|
    | 390 | oui | compacte |
    | 800 | oui | compacte |
    | **1024** | **oui** | **panneau** |
    | 1280 | non | panneau |

    Le plancher des cibles vit sous `@media (pointer: coarse)`. Une commande
    dessinée pour la souris, servie dans la disposition à panneau, et
    touchée au doigt : aucune des trois autres vues ne peut le voir.
  */
  { nom: 'tablette paysage', width: 1024, height: 768, tactile: true },
  { nom: 'PC', width: 1280, height: 800, tactile: false },
] as const

/**
 * Les états où l'on ausculte.
 *
 * Une première version n'examinait que l'écran d'accueil — et une injection
 * l'a démasquée : le profil altimétrique réécrasé passait au vert, parce
 * qu'il n'est pas encore dans le document à ce moment-là. Une règle qui ne
 * regarde qu'un écran ne garde qu'un écran.
 *
 * Cinq états. Les trois premiers sont les moments où l'on se sert de
 * l'application : on arrive, on charge une zone, on ouvre une fiche.
 *
 * Les deux derniers sont ceux qu'on oublie d'ausculter, et ce sont ceux où
 * l'on se sent le plus perdu :
 *
 * - le **mode simple** (issue #173) ne retire rien, il *cache*. Il change donc
 *   la mise en page de fond en comble — sections absentes, panneau plus
 *   court, feuille qui ne se remplit plus pareil — et aucune règle n'y
 *   tournait. Il existe pour Théo et Jeanine, c'est-à-dire pour les deux
 *   personas qui échouaient en autonomie : la seule mise en page qu'on ne
 *   mesurait pas était celle des gens qui en ont le plus besoin.
 * - une **zone sans itinéraire** met à l'écran un message d'erreur qui
 *   n'apparaît nulle part ailleurs. Un texte qui ne se voit qu'en cas
 *   d'échec est exactement celui qu'on n'a jamais regardé de près.
 *
 * Le sixième est arrivé le 25/08, et par le même chemin que le quatrième :
 * en cherchant ce que les cinq autres ne montraient pas. Le panneau
 * **« Trouver une sortie »** est un `<details>` replié — aucun des cinq
 * états ne l'ouvre, donc aucune de ses seize commandes n'avait jamais été
 * mesurée, dont les trois ajoutées la nuit précédente. Ce qui est replié par
 * défaut est ce qu'une sonde oublie par défaut.
 */
const ETATS = [
  'accueil',
  'zone chargée',
  'fiche ouverte',
  'mode simple',
  'zone sans itinéraire',
  'filtres ouverts',
  /*
    Les deux états que la sonde ne voyait pas, et le premier est le plus
    gênant : c'est **l'écran livré**.

    Depuis #322 les grands itinéraires sont repliés par défaut, et une ligne
    annonce combien sont masqués avec un bouton pour les rendre. Or tous les
    chemins de cette sonde appellent `afficherTousLesReseaux` juste après
    avoir chargé la zone — donc la ligne est cliquée et disparaît avant
    qu'aucune mesure ne la voie. La sonde mesurait six états, dont aucun
    n'était celui que quelqu'un ouvre.

    Le second est le bouton qui déplie les points d'intérêt (#322 volet 1) :
    il n'apparaît qu'au-delà d'une douzaine, et la fixture ordinaire en compte
    trop peu. Ce qui est replié par défaut est ce qu'une sonde oublie par
    défaut (§6quinquies) — deux fois de suite, pour la même raison.
  */
  'réseaux masqués',
  'points repliés',
  /*
    AUDIT_APPLICATIF_17_10.md, constat 1 : en disposition compacte
    (≤ 800 px), `App.tsx` ne monte même pas les sections non actives — pas
    un `<details>` replié cette fois, un filtrage par onglet entièrement
    équivalent dans ses effets (§6quinquies). Les six états précédents
    passent tous par l'onglet « carte » ou « progression » ; aucun n'avait
    jamais ouvert « sorties » ni « réglages ». La mesure à la main de
    l'audit n'a rien trouvé — ces deux états la rendent permanente plutôt
    que de la refaire dans six mois.
  */
  'sorties ouvert',
  'reglages ouvert',
  /*
    #544 puis #546 : le panneau de tracé ne s'ouvre qu'à la demande, et
    aucun des états précédents ne l'ouvrait. Sur grand écran, « Ma position »
    était posé sur « Enregistrer » ; sur téléphone, la feuille du panneau.
    Deux défauts trouvés à la main dans le même panneau, la même semaine —
    c'est l'état que la sonde aurait dû avoir (§6quinquies).
  */
  'tracé ouvert',
  /*
    #764 : sans zone, l'onglet « Progression » montre une phrase et un
    bouton qui mène au choix de zone. Aucun des onze états précédents ne
    l'ouvrait sans zone — tous chargent le Pilat d'abord (relecture adverse
    du 17/12, §6quinquies).
  */
  'progression sans zone',
  /*
    #912 : un GR en tronçons a son cadre et son résumé dans la liste, et
    aucune fixture des états précédents n'en contient (relecture du 27/12,
    §6quinquies).
  */
  'parcours groupé',
] as const
type Etat = (typeof ETATS)[number]

/**
 * Un import avec un nom et une attribution délibérément longs — le cas le
 * plus défavorable pour « Mes itinéraires », mesuré par l'audit du 17/10
 * (constat 2 : une attribution réelle peut dépasser 60 caractères).
 */
function geojsonLong(): string {
  return JSON.stringify({
    type: 'FeatureCollection',
    attribution: 'Communauté de Communes du Haut-Beaujolais et des Monts du Lyonnais',
    license: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Un nom de sentier délibérément long pour forcer le pire cas' },
        geometry: {
          type: 'LineString',
          coordinates: Array.from({ length: 30 }, (_, i) => [4.5 + i * 0.002, 45.4]),
        },
      },
    ],
  })
}

async function atteindre(
  page: Page,
  etat: Etat,
  compact: boolean,
): Promise<void> {
  const overpass = await mockExternalNetwork(page)
  await mockTilesOk(page)
  await mockElevation(page)
  // Depuis #594 (volet 2), l'unique GR d'une zone n'est plus replié : le
  // Pilat d'origine n'a plus rien à masquer. Trois GR, pour qu'il y en ait.
  if (etat === 'réseaux masqués') overpass.setFixture(pilatTroisGr())
  if (etat === 'parcours groupé') overpass.setFixture(grEnTroncons())
  /*
    Pour mesurer le bouton qui déplie les points d'intérêt, il faut qu'il y
    ait de quoi replier : la fixture ordinaire compte trop peu de points.
    La route est réenregistrée **avant** la navigation — Playwright donne la
    main à la plus récente.
  */
  if (etat === 'points repliés') {
    await page.route('**/api/interpreter', (route) => {
      const corps = route.request().postData() ?? ''
      if (!corps.includes('drinking_water')) return route.fallback()
      return route.fulfill({ json: beaucoupDePois() })
    })
  }
  await page.goto('/')
  await fermerLeGuide(page)
  if (etat === 'accueil') return
  if (etat === 'progression sans zone') {
    if (compact) await ouvrirOnglet(page, 'progression')
    /*
      La phrase n'existe qu'en disposition compacte (≤ 800 px) : à 1024, la
      tablette est tactile mais a le panneau, où le choix de zone est déjà
      là. On prouve qu'on mesure bien l'état voulu là où il existe.
    */
    if ((page.viewportSize()?.width ?? 0) <= 800) {
      await expect(page.getByTestId('progression-sans-zone')).toBeVisible()
    }
    return
  }

  /*
    Le réglage se pose **avant** de charger quoi que ce soit. L'ordre n'est
    pas une préférence : sur téléphone, le panneau des réglages vit sous un
    autre onglet, et la fiche ouverte le recouvre. C'est aussi l'ordre d'une
    personne qui règle son affichage puis s'en sert.
  */
  if (etat === 'mode simple') {
    await activerLeModeSimple(page, compact)
    /*
      On **prouve** que le mode a pris, au lieu de le supposer.

      Sans cela, un réglage qui n'aurait pas été coché laisserait la sonde
      remesurer l'état « zone chargée » sous un autre nom : trois tests verts
      de plus, et pas une mesure de plus. C'est le mode d'échec le plus
      coûteux de tous, parce qu'il ressemble à de la couverture.

      « Objectifs » est la section témoin : le mode simple la cache, et c'est
      la seule chose qu'on lui demande de vérifier ici.
    */
    await expect(page.getByTestId('objectifs')).toHaveCount(0)
    if (compact) await ouvrirOnglet(page, 'carte')
  }

  if (etat === 'zone sans itinéraire') {
    // Overpass répond, mais ne trouve rien : c'est le cas qui met le message
    // d'erreur à l'écran sans que rien ne soit tombé en panne.
    overpass.setFixture({ version: 0.6, elements: [] })
    await page.getByTestId('zone-loire').click()
    await expect(page.getByTestId('zone-error')).toBeVisible({
      timeout: 15_000,
    })
    return
  }

  if (etat === 'sorties ouvert' || etat === 'reglages ouvert') {
    if (compact) await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('custom-input').setInputFiles({
      name: 'pdipr-long.geojson',
      mimeType: 'application/geo+json',
      buffer: Buffer.from(geojsonLong(), 'utf-8'),
    })
    // On prouve que l'import a pris, pour la même raison que le mode
    // simple et les filtres le prouvent plus haut : sans cela, un import
    // resté muet ferait remesurer un onglet vide sous un autre nom.
    await expect(page.getByTestId('custom-list')).toContainText(
      'Un nom de sentier',
      { timeout: 15_000 },
    )
    if (etat === 'reglages ouvert') {
      if (compact) await ouvrirOnglet(page, 'reglages')
      await expect(page.getByTestId('settings')).toBeVisible()
    }
    return
  }

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', {
    timeout: 15_000,
  })
  /*
    L'état « réseaux masqués » est le seul à ne pas déplier : c'est
    précisément ce qu'il mesure — l'écran tel qu'il est livré, avec sa ligne
    d'annonce et son bouton.
  */
  if (etat === 'réseaux masqués') {
    /*
      Comme pour les filtres : en compact la liste vit sous l'onglet
      « progression », pas sous « carte ». La sonde me l'a réappris en
      rougissant six fois — trois largeurs tactiles, deux mesures — et le
      fichier le disait déjà vingt lignes plus bas.
    */
    if (compact) await ouvrirOnglet(page, 'progression')
    await expect(page.getByTestId('list-masques')).toBeVisible()
    return
  }
  await afficherTousLesReseaux(page)
  if (etat === 'zone chargée' || etat === 'mode simple') return
  if (etat === 'parcours groupé') {
    if (compact) await ouvrirOnglet(page, 'progression')
    await expect(page.getByTestId('parcours-groupe').first()).toBeVisible()
    return
  }

  if (etat === 'tracé ouvert') {
    if (compact) await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('custom-draw').click()
    // On prouve que le panneau est ouvert, pour la même raison que les
    // filtres : sans cela, un clic resté muet ferait remesurer « zone
    // chargée » sous un autre nom.
    await expect(page.getByTestId('route-drawer-save')).toBeVisible()
    return
  }

  if (etat === 'filtres ouverts') {
    /*
      La liste vit sous l'onglet « progression » en compact, et non sous
      « carte » : la sonde jetable qui a mené à cet état a cherché deux fois
      au mauvais endroit avant que l'inventaire du DOM ne le dise.
    */
    if (compact) await ouvrirOnglet(page, 'progression')
    const panneau = page.getByTestId('discovery-filters')
    await panneau.locator('summary').click()
    /*
      On **prouve** que le panneau s'est ouvert, comme le mode simple prouve
      qu'il a pris : sans cela, un `<details>` resté replié ferait remesurer
      l'état « zone chargée » sous un autre nom — trois tests verts de plus,
      pas une mesure de plus.
    */
    await expect(panneau.getByTestId('list-length')).toBeVisible()
    return
  }

  await ouvrirLaFiche(page, compact)

  if (etat === 'points repliés') {
    /*
      On **prouve** que le bouton est là, comme les filtres prouvent que le
      panneau s'est ouvert : sans cette assertion, une fixture qui aurait
      cessé de rendre assez de points ferait remesurer « fiche ouverte » sous
      un autre nom — un état de plus au tableau, pas une mesure de plus.
    */
    await expect(page.getByTestId('poi-deplier')).toBeVisible({
      timeout: 15_000,
    })
  }
}

/** Trente points sur le tracé, de quoi dépasser le seuil de repli. */
function beaucoupDePois(): unknown {
  return {
    version: 0.6,
    elements: Array.from({ length: 30 }, (_, i) => ({
      type: 'node',
      id: 9_700 + i,
      lat: 45.4,
      lon: 4.5 + i * 0.0012,
      tags: { amenity: 'drinking_water', name: `Fontaine ${String(i)}` },
    })),
  }
}

/**
 * Ouvrir la fiche détail, quelle que soit la largeur.
 *
 * Séparé d'`atteindre` parce que **l'ordre compte** : un réglage se pose
 * avant d'ouvrir la fiche, comme une personne le fait — et parce que la
 * fiche ouverte recouvre le panneau des réglages, si bien que l'inverse ne
 * marche pas du tout. Le test l'a appris en essayant.
 */
async function ouvrirLaFiche(page: Page, compact: boolean): Promise<void> {
  /*
    On boucle sur **l'état final voulu** — la fiche est ouverte — en tentant
    chaque geste à chaque tour, plutôt que de chercher un ordre sûr
    (CLAUDE.md §6ter).

    La première version demandait « la liste est-elle visible ? » puis
    cliquait. Elle a marché jusqu'à ce que le mode gros texte replie la
    feuille : `isVisible` répondait **oui** sur une liste écrêtée par un
    ancêtre en `overflow: hidden`, et le clic tombait sur la poignée, qui
    interceptait. C'est le §1bis, dans le test qui existe pour l'appliquer.

    Aucun de ces clics n'est asserté : c'est la convergence qui l'est. Un
    `catch` ici n'avale pas une assertion, il avale une tentative.
  */
  const fiche = page.getByTestId('itinerary-detail')
  await expect
    .poll(
      async () => {
        if (await fiche.isVisible().catch(() => false)) return true

        if (compact) {
          for (const cible of ['onglet-progression', 'sheet-handle']) {
            await page
              .getByTestId(cible)
              .click({ timeout: 1_000 })
              .catch(() => undefined)
          }
        }
        await page
          .getByTestId('itinerary-list')
          .getByRole('button', { name: /GR 7/ })
          .first()
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        await page
          .getByTestId('itinerary-card-detail-link')
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        return false
      },
      { timeout: 30_000 },
    )
    .toBe(true)

  // Le profil arrive du réseau : sans l'attendre, on ausculte une fiche à
  // moitié rendue et l'on ne mesure rien de ce qu'on croit mesurer.
  await expect(page.getByTestId('elevation-chart')).toBeVisible({
    timeout: 15_000,
  })
}

/**
 * Ce qui est peint au centre de chaque case d'un quadrillage posé sur un
 * élément, quand ce n'est pas lui.
 *
 * `elementFromPoint` répond à la seule question qui compte — « qu'est-ce que
 * le doigt touchera ici » — là où les rectangles n'y répondent pas.
 */
async function recouvrementsDe(page: Page, testId: string) {
  return recouvrementsDuSelecteur(page, `[data-testid="${testId}"]`)
}

/**
 * Les commandes d'un panneau dont une partie est peinte par autre chose.
 *
 * La grille de `recouvrementsDuSelecteur` échantillonne quatre colonnes :
 * à 390 px, aucune ne tombait entre x 338 et 382, et « Ma position » a pu
 * peindre le « × » du tracé sans qu'elle le voie (#554). La grille se pose
 * donc sur chaque commande, plutôt que sur le panneau entier.
 *
 * Neuf points par commande, et pas son seul centre : mesuré le 19/10, le
 * bouton descendait jusqu'à y 372 sur un « × » centré en y 375. Le centre
 * restait libre, le tiers haut du « × » lançait la géolocalisation.
 *
 * Une commande défilée hors du panneau n'est pas recouverte : elle est
 * ailleurs, et seul ce qui tombe dans la partie visible du panneau compte.
 */
async function commandesRecouvertesDans(page: Page, testId: string) {
  return page.evaluate(
    ({ id, liste }: { id: string; liste: string }) => {
      const panneau = document.querySelector(`[data-testid="${id}"]`)
      if (!panneau) return []
      const cadre = panneau.getBoundingClientRect()
      const trouves: { commande: string; quoi: string }[] = []
      for (const commande of panneau.querySelectorAll(liste)) {
        const r = commande.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        let dessus: Element | null = null
        for (const fx of [0.2, 0.5, 0.8]) {
          for (const fy of [0.2, 0.5, 0.8]) {
            const x = r.x + r.width * fx
            const y = r.y + r.height * fy
            if (x < cadre.left || x > cadre.right) continue
            if (y < cadre.top || y > cadre.bottom) continue
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
            const peint = document.elementFromPoint(x, y)
            if (!peint || commande === peint || commande.contains(peint)) {
              continue
            }
            dessus = peint
          }
        }
        if (!dessus) continue
        trouves.push({
          commande:
            commande.getAttribute('data-testid') ??
            commande.getAttribute('aria-label') ??
            commande.tagName.toLowerCase(),
          quoi:
            dessus.getAttribute('data-testid') ??
            dessus.closest('[data-testid]')?.getAttribute('data-testid') ??
            dessus.tagName.toLowerCase(),
        })
      }
      return trouves
    },
    { id: testId, liste: CIBLES_TACTILES },
  )
}

/**
 * La même question, posée à un sélecteur quelconque.
 *
 * `recouvrementsDe` ne savait viser qu'un `data-testid`, et c'est ce qui a
 * laissé passer #392 : le contrôle d'attribution de MapLibre n'en porte pas
 * — il appartient à la bibliothèque — donc la question 1 ne pouvait pas
 * l'atteindre, et ne l'atteignait pas.
 *
 * Généralisée plutôt que recopiée : la grille d'échantillonnage et la règle
 * « un ancêtre n'est pas un recouvrement » vivent ici une seule fois (§4).
 */
async function recouvrementsDuSelecteur(page: Page, selecteur: string) {
  return page.evaluate((sel: string) => {
    const cible = document.querySelector(sel)
    if (!cible) return []
    const r = cible.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return []
    const trouves: { quoi: string; x: number; y: number }[] = []
    for (let i = 1; i <= 4; i++) {
      for (let j = 1; j <= 8; j++) {
        const x = r.x + (r.width * i) / 5
        const y = r.y + (r.height * j) / 9
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
        const dessus = document.elementFromPoint(x, y)
        if (!dessus || cible === dessus || cible.contains(dessus)) continue
        // Un ancêtre n'est pas un recouvrement : c'est le cas quand la case
        // tombe sur une zone transparente de la cible.
        if (dessus.contains(cible)) continue
        trouves.push({
          quoi:
            dessus.getAttribute('data-testid') ??
            dessus.closest('[data-testid]')?.getAttribute('data-testid') ??
            dessus.tagName.toLowerCase(),
          x: Math.round(x),
          y: Math.round(y),
        })
      }
    }
    return trouves
  }, selecteur)
}

/**
 * Ce qui déborde en largeur — la page **et** chacun de ses conteneurs.
 *
 * Nommée plutôt que recopiée. Elle l'était : une copie dans les règles
 * générales, une autre dans le bloc « gros texte ». J'ai corrigé la première
 * et laissé la seconde, si bien qu'une injection franche — un en-tête
 * d'accordéon à mille six cents pixels — restait verte dans le mode même
 * qu'elle visait. Trois gardes recopiées et une quatrième oubliée, c'est le
 * mode d'échec de CLAUDE.md §4, et il s'est produit dans le fichier écrit
 * pour l'empêcher.
 */
async function debordementsEnLargeur(page: Page) {
  return page.evaluate(() => {
    const trouves: { quoi: string; contenu: number; cadre: number }[] = []

    // La page entière, d'abord : un défilement latéral que personne ne
    // cherche et qui déplace tout le reste.
    const racine = document.documentElement
    if (racine.scrollWidth > window.innerWidth + 1) {
      trouves.push({
        quoi: 'la page',
        contenu: racine.scrollWidth,
        cadre: window.innerWidth,
      })
    }

    /*
      Puis **chaque conteneur**. Un en-tête trop large posé dans la colonne
      latérale ne fait pas déborder la page : la colonne le rogne, et le
      `scrollWidth` du document ne bouge pas. Le texte, lui, est coupé et
      inatteignable.

      `overflow-x: hidden` est le cas dangereux — coupé sans recours. `auto`
      et `scroll` sont comptés aussi : rien ici n'a de raison de défiler
      latéralement, et un panneau qui s'y met est un accident.
    */
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (!(el instanceof HTMLElement)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 8 || r.height < 8) continue
      if (el.scrollWidth <= el.clientWidth + 2) continue
      const style = getComputedStyle(el)
      if (style.overflowX === 'visible') continue
      // La carte gère son propre débordement : sa toile est plus large que
      // le cadre par construction, c'est ainsi qu'on la déplace.
      if (el.closest('.maplibregl-map')) continue
      /*
        Une troncature **déclarée** n'est pas un rognage.

        `text-overflow: ellipsis` avec `white-space: nowrap` dit « coupe et
        montre des points de suspension » : c'est une décision de mise en
        page, et le lecteur voit qu'il manque quelque chose. Un rognage sans
        marque, lui, ment.

        Trouvé le 24/08 : la sonde dénonçait le sous-titre d'un itinéraire
        dans la liste — 233 px de nom dans 214 — alors qu'il s'élide comme
        prévu. Une règle qui rougit sur une intention finit désactivée, et ne
        garde alors plus rien.

        Reste une question qu'aucune mesure ne tranche, et qui appartient à
        une personne : **en gros texte, élider davantage va-t-il contre le
        but** ? Celui qui agrandit les textes est justement celui qui lit
        mal. C'est écrit dans `docs/AUDIT_UX_24_08.md` plutôt qu'inventé ici.
      */
      if (style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap') {
        continue
      }
      trouves.push({
        quoi:
          el.getAttribute('data-testid') ??
          `${el.tagName.toLowerCase()}.${el.className.slice(0, 24)}`,
        contenu: el.scrollWidth,
        cadre: el.clientWidth,
      })
    }
    return trouves
  })
}

/**
 * Les familles de boutons peints, par leur signature : fond, style de bord,
 * rayon (#726). Mesurées le 03/12 sur les onze états aux quatre largeurs,
 * thème clair — treize signatures, dont une native. Les noms sont donnés au
 * jugement ; les signatures, elles, sont mesurées. Il en reste douze depuis
 * #785 : le « secondaire pâle » `rgb(252, 253, 252)` était une teinte de
 * transition de survol, relevée par une mesure unique.
 *
 * Cette liste ne doit que **décroître** : la consolidation (#728, #729,
 * #730) en retire, une famille neuve est une décision écrite ici. Les quatre
 * dernières sont celles que la consolidation doit résorber (#729).
 */
const FAMILLES_DE_BOUTONS: Readonly<Record<string, string>> = {
  // À l'encre depuis #733 : le rouge est rendu au balisage GR.
  'rgb(30, 43, 35) | solid | 6px': 'action principale',
  'rgb(231, 233, 228) | solid | 6px': 'action secondaire',
  'rgb(255, 255, 255) | solid | 6px': 'ligne de liste ou bouton de fiche',
  'rgba(0, 0, 0, 0) | none | 0px': 'onglet',
  'rgba(0, 0, 0, 0) | none | 6px': 'discret (fermer, actualiser, parcourir)',
  'rgb(250, 247, 242) | none | 14px 14px 0px 0px': 'poignée de feuille',
  'rgb(250, 247, 242) | solid | 22px': 'flottant de carte',
  // À résorber (#729) : variantes d'une des familles ci-dessus.
  'rgba(0, 0, 0, 0) | solid | 4px': 'contour, rayon 4 (objectif, partager)',
  'rgba(0, 0, 0, 0) | solid | 6px': 'contour, rayon 6 (À propos)',
  'rgb(250, 247, 242) | none | 6px': 'replier le panneau',
  'rgb(255, 255, 255) | solid | 4px': 'ligne, rayon 4 (points d’intérêt)',
}

/**
 * Les boutons tolérés **par leur nom**, hors des familles, et pourquoi.
 * Le style natif du navigateur (bord `outset`) n'est une famille de
 * personne : il est exclu de la liste ci-dessus, et chaque bouton qui le
 * porterait serait nommé ici jusqu'à son correctif. Vide depuis #727.
 */
const EXCEPTIONS_DE_BOUTONS: Readonly<Record<string, string>> = {}

/** Les boutons peints (mesure de la question 4) et leur signature. */
async function boutonsPeints(page: Page): Promise<{ quoi: string; cle: string }[]> {
  return page.evaluate(() => {
    const trouves: { quoi: string; cle: string }[] = []
    const selecteur = 'button, [role="button"], input[type="submit"], input[type="button"]'
    for (const el of document.querySelectorAll<HTMLElement>(selecteur)) {
      // Les commandes de MapLibre ne sont pas les nôtres (A2, #749).
      if (el.closest('.maplibregl-ctrl')) continue
      // Un bouton désactivé se peint à part, et c'est voulu (boutons.spec.ts).
      if ((el as HTMLButtonElement).disabled) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
      const dessus = document.elementFromPoint(x, y)
      if (!dessus || !(el === dessus || el.contains(dessus))) continue
      const st = getComputedStyle(el)
      trouves.push({
        quoi: el.getAttribute('data-testid') ?? `${el.tagName.toLowerCase()}.${el.className.slice(0, 30)}`,
        cle: [st.backgroundColor, st.borderStyle, st.borderRadius].join(' | '),
      })
    }
    return trouves
  })
}

for (const vue of LARGEURS) {
  for (const etat of ETATS) {
    test.describe(`règles d’écran — ${vue.nom}, ${etat}`, () => {
      test.use({
        viewport: { width: vue.width, height: vue.height },
        hasTouch: vue.tactile,
      })

      /**
       * Les quatre questions ci-dessous vivaient dans quatre `test()`
       * séparés, chacun rejouant `atteindre()` depuis zéro pour la même
       * paire (largeur, état). Mesuré le 14/09 (#491, le fil resté ouvert
       * après le reste de l'issue) : 128 appels réels là où 32 auraient
       * rendu la même information, et 331,9 s sur les 386 s du fichier dans
       * cette seule redondance.
       *
       * `expect.soft` — et `expect.soft.poll` pour les deux qui convergent —
       * gardent la propriété qui comptait dans la version à quatre tests :
       * les quatre défauts possibles sont **tous** rapportés dans un même
       * run. Une assertion dure aurait arrêté le test au premier échec et
       * caché les trois autres, ce qui aurait affaibli §6quinquies (« une
       * sonde se juge sur ce qu'elle trouve »). Vérifié à la main avant
       * d'y toucher : une assertion `soft` ratée n'interrompt pas
       * l'exécution du test, et `soft.poll` conserve la même convergence
       * par intervalles que `poll` (§6ter) au lieu de figer une photo.
       *
       * Ce que ce regroupement ne change pas : la fixture `page` standard
       * reste seule en jeu, `atteindre()` n'est pas modifiée, aucun contexte
       * n'est fabriqué à la main — donc pas de perte de la trace automatique
       * à la première reprise en CI, et pas de risque sur la distribution
       * des tests entre exécutants.
       */
      test('les quatre questions d’écran', async ({ page }) => {
        await atteindre(page, etat, vue.tactile)

        await test.step(
          'une alerte est dans la fenêtre, et peinte',
          async () => {
            /*
              Question 6. Ce qui répond à une action est-il là où la personne
              regarde ?

              Zoé a essayé Nouméa depuis un portable et n'a rien vu (#497).
              Le message « aucun itinéraire trouvé » existait, il était même
              assertée ici — mais 474 px sous la ligne de flottaison, et
              945 px sous le bouton qui l'avait provoqué.

              Cette sonde était **verte dessus**, et pour la raison exacte
              que le §1bis décrit : l'état « zone sans itinéraire » se
              contentait d'un `toBeVisible()`, qui répond « oui » pour un
              élément parfaitement hors de l'écran. Le commentaire qui
              l'accompagnait disait « met le message à l'écran » — un
              §4bis, une justification qui affirme et qui était fausse.

              La règle porte sur **tout `role="alert"`**, pas sur ce
              message-là : une alerte est par définition ce qu'on montre à
              quelqu'un qui n'a rien demandé de plus, et une alerte hors
              cadre n'alerte personne.

              `.poll` parce qu'un `scrollIntoView` court après le rendu :
              une mesure unique lirait la position d'avant le défilement
              (§6ter). Une alerte réellement hors cadre, elle, y reste.
            */
            await expect
              .soft.poll(
                async () =>
                  await page.evaluate(() =>
                    Array.from(document.querySelectorAll('[role="alert"]'))
                      .filter((el) => {
                        const r = el.getBoundingClientRect()
                        return r.width > 0 && r.height > 0
                      })
                      .map((el) => {
                        const r = el.getBoundingClientRect()
                        const x = r.left + r.width / 2
                        const y = r.top + r.height / 2
                        const peint = document.elementFromPoint(x, y)
                        return {
                          quoi:
                            el.getAttribute('data-testid') ??
                            el.textContent.slice(0, 40),
                          haut: Math.round(r.top),
                          bas: Math.round(r.bottom),
                          fenetre: window.innerHeight,
                          peinte: peint !== null && el.contains(peint),
                        }
                      })
                      .filter(
                        (m) =>
                          m.haut < 0 || m.bas > m.fenetre || !m.peinte,
                      ),
                  ),
                {
                  message:
                    'alertes hors de la fenêtre ou non peintes — personne ne les voit',
                },
              )
              .toEqual([])
          },
        )

        await test.step(
          'rien ne déborde en largeur, ni la page ni ses panneaux',
          async () => {
            /*
              Question 5. Un débordement horizontal de la page entière n'est
              jamais voulu : il vient d'un mot trop long, d'un tableau,
              d'une largeur en dur. Il donne un défilement latéral que
              personne ne cherche et qui déplace tout le reste.

              On boucle sur l'état final voulu plutôt que de prendre une
              photo (CLAUDE.md §6ter et §1bis).

              Le 25/08, ce test est tombé **une fois**, sur « PC, filtres
              ouverts », et **uniquement en suite complète** : relancé seul,
              puis sur son fichier entier, puis avec le champ rempli d'une
              longue phrase, il n'a plus jamais rien trouvé — page à
              1 280 px, zéro panneau en débordement. C'est la signature de
              cette famille : la fenêtre ne s'ouvre que sous charge, quand
              une mesure tombe avant que la mise en page ne se soit posée.

              Ce n'est pas une assertion amollie. Un débordement **réel**
              est permanent : il survit à toutes les tentatives et fait
              échouer la convergence, message et chiffres compris. Ce que
              la boucle retire, c'est le seul cas où l'ancienne version
              avait tort — l'instant.
            */
            await expect
              .soft.poll(async () => await debordementsEnLargeur(page), {
                message: 'débordements en largeur qui ne se résorbent pas',
              })
              .toEqual([])
          },
        )

        await test.step('aucun dessin vectoriel n’est écrasé', async () => {
          /*
            Question 2. Chaque dessin vectoriel est rendu au rapport où il a
            été composé — sauf s'il déclare expressément le contraire par un
            `preserveAspectRatio="none"` **et** une boîte au bon rapport, ce
            qui n'est pas une exception mais la façon correcte d'exagérer
            une échelle.

            Le profil altimétrique tombait exactement là : `viewBox` 3,2
            rendu 4,9 pendant des semaines.
          */
          const ecrases = await page.evaluate(() => {
            const mauvais: { id: string; rendu: number; dessin: number }[] =
              []
            for (const svg of Array.from(document.querySelectorAll('svg'))) {
              const vb = svg.getAttribute('viewBox')
              if (!vb) continue
              const [, , l, h] = vb.split(/[\s,]+/).map(Number)
              if (!l || !h) continue
              const r = svg.getBoundingClientRect()
              if (r.width < 8 || r.height < 8) continue
              const rendu = r.width / r.height
              const dessin = l / h
              if (rendu / dessin < 0.9 || rendu / dessin > 1.1) {
                mauvais.push({
                  id:
                    svg.getAttribute('data-testid') ??
                    svg.getAttribute('aria-label')?.slice(0, 30) ??
                    'svg',
                  rendu: Math.round(rendu * 100) / 100,
                  dessin: Math.round(dessin * 100) / 100,
                })
              }
            }
            return mauvais
          })
          expect
            .soft(ecrases, `dessins écrasés : ${JSON.stringify(ecrases)}`)
            .toEqual([])
        })

        await test.step(
          'les cibles font la taille du geste qui les vise',
          async () => {
            /*
              Question 4. Deux seuils, parce que les normes en donnent deux
              — et qu'un seuil unique aurait été soit inapplicable, soit
              inutile.

              - **44 px sous le point de rupture** : c'est un doigt. WCAG
                2.5.5 (niveau AAA) le pose, l'audit mobile de ce dépôt
                aussi, et la barre d'onglets le respecte déjà.
              - **24 px au-dessus** : c'est un curseur. WCAG 2.5.8, ajouté
                en 2.2 au niveau AA précisément parce que 44 px partout
                dévaste une interface dense de bureau.

              Ce sont des seuils de **présentation** et ils viennent d'une
              norme publiée, pas de mon jugement — c'est la différence que
              CLAUDE.md §2 demande de faire.

              Deux exclusions, et il faut dire pourquoi :

              - **un lien dans une phrase** n'est pas une cible tactile mais
                du texte cliquable ; l'exiger à 44 px casserait le
                paragraphe, et WCAG 2.5.8 l'exclut nommément ;
              - **les liens d'attribution de MapLibre** — même raison de
                fond, plus une raison technique : ce sont des boîtes en
                ligne, sur lesquelles `min-height` n'a aucun effet.

              Les **boutons** de MapLibre, eux, sont dans le compte : zoom,
              boussole, bascule d'attribution. Ils sont dans notre DOM et
              sous notre doigt, et ils étaient à 29 px. Ce qui reste listé
              sans bloquer est donc réduit aux liens d'attribution — assez
              peu pour que la liste garde un sens.

              Ce que la question ne voyait pas jusqu'au 25/08 : elle
              interrogeait `button, a[href], summary, [role="button"],
              input[type="range"]`. **Ni `select`, ni `input` hors `range`,
              ni `textarea`** : vingt-cinq commandes du dépôt, dont les
              seize du panneau de filtres, n'avaient jamais été mesurées.
              Elles se sont révélées toutes à 44 px — le plancher CSS les
              tenait déjà — mais c'était par chance, pas par surveillance.

              **La cible d'une case à cocher est son `label`, pas la
              case.** Une case fait treize pixels ; cliquer son étiquette
              la bascule, et c'est garanti par HTML, pas par une
              convention. Mesurer la case seule rapporterait un défaut là
              où le doigt a de la place.

              Cette indulgence s'arrête là. Pour un `select`, un champ de
              texte ou un `textarea`, cliquer l'étiquette **donne le focus
              sans ouvrir la liste ni poser le curseur** : ce qu'on vise
              reste la commande. Leur accorder la boîte de l'étiquette
              aurait déclaré conforme un menu de douze pixels posé à côté
              d'un long libellé.
            */
            // Le geste décide, pas la place : une tablette large se touche.
            const plancherHaut = vue.tactile ? 44 : 24
            const resultat = await page.evaluate(
              ({ plancher, liste }: { plancher: number; liste: string }) => {
                const notres: { quoi: string; l: number; h: number }[] = []
                const maplibre: { quoi: string; l: number; h: number }[] = []
                const cibles = document.querySelectorAll(liste)
                for (const el of Array.from(cibles)) {
                  const propre = el.getBoundingClientRect()
                  if (propre.width < 2 || propre.height < 2) continue
                  const style = getComputedStyle(el)
                  if (
                    style.visibility === 'hidden' ||
                    style.display === 'none'
                  ) {
                    continue
                  }
                  if (el.tagName === 'A' && el.closest('p, li, span')) continue
                  // Voir plus haut : seules la case et le bouton radio
                  // héritent de la boîte de leur étiquette.
                  const coche =
                    el instanceof HTMLInputElement &&
                    (el.type === 'checkbox' || el.type === 'radio')
                  const etiquette = coche ? el.closest('label') : null
                  const r = (etiquette ?? el).getBoundingClientRect()
                  if (r.height >= plancher && r.width >= plancher) continue
                  const fiche = {
                    quoi:
                      el.getAttribute('data-testid') ??
                      el.getAttribute('aria-label') ??
                      (etiquette ?? el).textContent.trim().slice(0, 28),
                    l: Math.round(r.width),
                    h: Math.round(r.height),
                  }
                  if (el.closest('.maplibregl-ctrl')) maplibre.push(fiche)
                  else notres.push(fiche)
                }
                return { notres, maplibre }
              },
              { plancher: plancherHaut, liste: CIBLES_TACTILES },
            )

            // Ce que la bibliothèque rend, relevé mais pas bloquant : voir
            // plus haut.
            if (resultat.maplibre.length > 0) {
              console.log(
                `[maplibre ${vue.nom}] ${String(resultat.maplibre.length)} commandes sous ${String(plancherHaut)} px : ${JSON.stringify(resultat.maplibre)}`,
              )
            }

            expect
              .soft(
                resultat.notres,
                `cibles sous ${String(plancherHaut)} px : ${JSON.stringify(resultat.notres)}`,
              )
              .toEqual([])
          },
        )
        await test.step(
          'chaque bouton peint appartient à une famille connue',
          async () => {
            /*
              #726 (audit design du 02/12, constat D1) : les jetons sont
              gardés par `jetons.test.ts`, la couche au-dessus ne l'était
              par rien — 19 familles de boutons étaient nées ainsi. Ici,
              chaque bouton **peint** (même mesure que la question 4) doit
              tomber dans `FAMILLES_DE_BOUTONS`. Une famille neuve est une
              décision : elle s'écrit dans la liste, ou elle ne passe pas.
            */
            /*
              Convergence, pas une photo (#785, §6ter) : un bouton qu'on
              vient de toucher est en transition de couleur (survol, 0,15 s),
              et une mesure unique relevait ses teintes intermédiaires. Une
              famille réellement neuve est permanente : elle survit à toutes
              les tentatives, et la convergence échoue en la nommant.
            */
            const horsFamille = async () =>
              (await boutonsPeints(page)).filter(
                (b) => !(b.cle in FAMILLES_DE_BOUTONS) && !(b.quoi in EXCEPTIONS_DE_BOUTONS),
              )
            await expect
              .soft.poll(horsFamille, {
                message:
                  'boutons hors des familles connues (tests/e2e/regles-d-ecran.spec.ts, FAMILLES_DE_BOUTONS)',
                timeout: 5_000,
              })
              .toEqual([])
          },
        )
      })
    })
  }
}

for (const vue of LARGEURS) {
  test.describe(`rien par-dessus les panneaux — ${vue.nom}`, () => {
    test.use({
      viewport: { width: vue.width, height: vue.height },
      hasTouch: vue.tactile,
    })

    test('la fiche reste entièrement atteignable', async ({ page }) => {
      await atteindre(page, 'fiche ouverte', vue.tactile)
      const dessus = await recouvrementsDe(page, 'itinerary-detail')
      expect(
        dessus,
        `fiche recouverte à ${vue.nom} par ${JSON.stringify(dessus)}`,
      ).toEqual([])
    })

    /*
      L'état « tracé ouvert » seul ne gardait rien : vérifié le 19/10 en
      remettant le panneau à `bottom: 0`, les quatre questions d'écran sont
      restées vertes, aucune ne regardait ce panneau. C'est cette question-ci
      qui devait le voir (#546).
    */
    test('le panneau de tracé reste entièrement atteignable', async ({ page }) => {
      await atteindre(page, 'tracé ouvert', vue.tactile)
      await expect
        .poll(() => recouvrementsDe(page, 'route-drawer'), {
          message: `panneau de tracé recouvert à ${vue.nom}`,
        })
        .toEqual([])
      // Chaque commande, que la grille du panneau pouvait manquer (#554).
      await expect
        .poll(() => commandesRecouvertesDans(page, 'route-drawer'), {
          message: `commande du tracé recouverte à ${vue.nom}`,
        })
        .toEqual([])
    })

    /*
      #554 encore : sous 801 px, la règle `top: 224px` s'ajoutait au `bottom`
      du tracé ouvert, et « Ma position » s'étirait en capsule — 44 × 88 à
      390, 44 × 144 à 800. Ni recouvrement ni débordement : aucune des
      questions d'écran ne regardait la forme d'un bouton rond. La fiche
      ouverte pose son propre `bottom` par la même mécanique : elle est
      mesurée avec.
    */
    for (const etat of ['tracé ouvert', 'fiche ouverte'] as const) {
      test(`« Ma position » garde sa forme, ${etat}`, async ({ page }) => {
        await atteindre(page, etat, vue.tactile)
        await expect
          .poll(
            () =>
              page.getByTestId('locate-toggle').evaluate((el) => {
                const r = el.getBoundingClientRect()
                return Math.round(r.height)
              }),
            { message: `hauteur de « Ma position » à ${vue.nom}, ${etat}` },
          )
          .toBeLessThanOrEqual(48)
      })
    }
  })
}

/**
 * Le crédit de la carte reste-t-il peint ? (issue #392)
 *
 * ## Ce que la question 1 ne demandait pas
 *
 * Elle interroge la fiche et les panneaux — tout ce qui porte un
 * `data-testid`. Le contrôle d'attribution de MapLibre n'en porte pas : il
 * appartient à la bibliothèque. Il n'était donc dans aucune liste, et la
 * sonde était verte pendant que, mesuré, **zéro point sur vingt** en était
 * peint à 390 comme à 800.
 *
 * Ce n'est pas un détail d'affichage. L'ODbL et la Licence Ouverte demandent
 * le crédit sur ce qui est montré ; une mention servie, présente dans le DOM
 * et recouverte n'est pas une mention. `toContainText` l'aurait pourtant
 * validée — c'est le §1bis, et il coûte ici une licence.
 *
 * ## L'état choisi, et pourquoi celui-là
 *
 * « zone chargée », c'est-à-dire la feuille à mi-hauteur : la disposition
 * livrée dès qu'on choisit une zone, et celle où la carte est visible **en
 * même temps** que le panneau. C'est là que le crédit est dû et qu'il
 * manquait.
 *
 * La feuille dépliée en grand n'est pas éprouvée ici : elle ne laisse que
 * 24 px de carte, ce qui n'est pas une carte affichée. Le dire plutôt que de
 * le taire — c'est une décision, pas une mesure (§2).
 */
for (const vue of LARGEURS) {
  test.describe(`le crédit de la carte reste peint — ${vue.nom}`, () => {
    test.use({
      viewport: { width: vue.width, height: vue.height },
      hasTouch: vue.tactile,
    })

    test('rien ne recouvre l’attribution de la carte', async ({ page }) => {
      await atteindre(page, 'zone chargée', vue.tactile)
      const dessus = await recouvrementsDuSelecteur(
        page,
        '.maplibregl-ctrl-attrib-inner',
      )
      expect(
        dessus,
        `crédit de la carte recouvert à ${vue.nom} par ${JSON.stringify(dessus)}`,
      ).toEqual([])
    })
  })
}

/**
 * Les mêmes questions, en gros texte.
 *
 * L'application propose d'agrandir les textes (issue #173) — pour Théo, qui
 * lit mal de près, et pour tous ceux qui regardent un écran au soleil, à
 * bout de bras, en montagne. C'est un mode que personne n'avait ausculté :
 * les règles d'écran tournaient sur la taille par défaut, c'est-à-dire sur
 * la seule configuration où l'on est sûr que tout tient.
 *
 * Or agrandir les textes est exactement ce qui fait déborder une page,
 * écrase un dessin dont la boîte est fixe, et pousse un bouton hors du
 * cadre. Un mode d'accessibilité non testé est une promesse d'accessibilité,
 * pas une accessibilité.
 *
 * Deux largeurs, l'état le plus dense : c'est là que la place manque.
 */
/**
 * Amène la feuille à une position, en touchant la poignée jusqu'à y être :
 * c'est la convergence qui est assertée, pas chaque clic (§6ter). Sans
 * poignée — au-dessus du point de rupture — rien à faire.
 */
async function amenerLaFeuille(page: Page, position: string): Promise<void> {
  const poignee = page.getByTestId('sheet-handle')
  if (!(await poignee.isVisible().catch(() => false))) return
  const feuille = page.getByTestId('sidebar')
  await expect
    .poll(async () => {
      if ((await feuille.getAttribute('data-position')) === position) return true
      await poignee.click({ timeout: 1_000 }).catch(() => undefined)
      return false
    })
    .toBe(true)
}

const AVEC_GROS_TEXTE = [
  { nom: 'téléphone', width: 390, height: 844, tactile: true },
  { nom: 'PC', width: 1280, height: 800, tactile: false },
] as const

for (const vue of AVEC_GROS_TEXTE) {
  test.describe(`gros texte — ${vue.nom}`, () => {
    test.use({
      viewport: { width: vue.width, height: vue.height },
      hasTouch: vue.tactile,
    })

    test('rien ne déborde en largeur', async ({ page }) => {
      await atteindre(page, 'zone chargée', vue.tactile)
      await activerLeGrosTexte(page, vue.tactile)
      const debords = await debordementsEnLargeur(page)
      expect(
        debords,
        `débordements en gros texte : ${JSON.stringify(debords)}`,
      ).toEqual([])
    })

    test('le profil n’est pas écrasé', async ({ page }) => {
      await atteindre(page, 'zone chargée', vue.tactile)
      await activerLeGrosTexte(page, vue.tactile)
      await ouvrirLaFiche(page, vue.tactile)
      const ecrases = await page.evaluate(() => {
        const mauvais: { id: string; rendu: number; dessin: number }[] = []
        for (const svg of Array.from(document.querySelectorAll('svg'))) {
          const vb = svg.getAttribute('viewBox')
          if (!vb) continue
          const [, , l, h] = vb.split(/[\s,]+/).map(Number)
          if (!l || !h) continue
          const r = svg.getBoundingClientRect()
          if (r.width < 8 || r.height < 8) continue
          const rendu = r.width / r.height
          const dessin = l / h
          if (rendu / dessin < 0.9 || rendu / dessin > 1.1) {
            mauvais.push({
              id: svg.getAttribute('data-testid') ?? 'svg',
              rendu: Math.round(rendu * 100) / 100,
              dessin: Math.round(dessin * 100) / 100,
            })
          }
        }
        return mauvais
      })
      expect(ecrases, `dessins écrasés : ${JSON.stringify(ecrases)}`).toEqual(
        [],
      )
    })

    /**
     * Le cas qui motive tout le reste : agrandir les textes grandit les
     * boutons, et un bouton qui grandit peut sortir de son conteneur ou
     * chevaucher son voisin. On mesure ce qui est **peint**, pas ce qui est
     * déclaré.
     */
    /**
     * #556 : en gros texte à 390, l'en-tête passait de 60 à 161 px, et ce qui
     * se posait sous lui à une hauteur fixe tombait sous la feuille ou sous
     * le crédit — « Ma position » peint par la poignée, la boussole par le
     * crédit — et « Progression » se coupait en deux, sa seconde ligne
     * hors de l'écran. La sonde ne mesurait ici que le débordement.
     */
    test('les commandes de la carte et les onglets sont peints, en entier', async ({
      page,
    }) => {
      await atteindre(page, 'zone chargée', vue.tactile)
      await activerLeGrosTexte(page, vue.tactile)
      // Activer le gros texte laisse la feuille pleine, sur les réglages :
      // elle couvre alors toute la carte, et des commandes de carte dessous
      // ne sont pas un défaut. On mesure là où la carte se lit.
      await ouvrirOnglet(page, 'carte')
      const cibles = [
        '[data-testid="locate-toggle"]',
        '.maplibregl-ctrl-compass',
        ...ONGLETS.map((cle) => `[data-testid="onglet-${cle}"]`),
      ]
      // Feuille repliée, puis à mi-course — l'état d'une zone qu'on vient de
      // choisir, celui où l'issue a mesuré « Ma position » sous la feuille.
      // Au-dessus du point de rupture, il n'y a pas de feuille : un tour.
      for (const position of ['repliee', 'moitie']) {
        await amenerLaFeuille(page, position)
        await expect
          .poll(async () => {
            const fautes: unknown[] = []
            for (const sel of cibles) {
              const dessus = await recouvrementsDuSelecteur(page, sel)
              if (dessus.length > 0) fautes.push({ sel, dessus: dessus[0] })
              const hors = await page.evaluate((s: string) => {
                const e = document.querySelector(s)
                if (!e) return false
                const r = e.getBoundingClientRect()
                return (
                  r.bottom > innerHeight + 0.5 ||
                  e.scrollHeight > e.clientHeight + 1
                )
              }, sel)
              if (hors) fautes.push({ sel, hors: true })
            }
            return { position, fautes }
          })
          .toEqual({ position, fautes: [] })
      }
    })

    test('la fiche reste entièrement atteignable', async ({ page }) => {
      await atteindre(page, 'zone chargée', vue.tactile)
      await activerLeGrosTexte(page, vue.tactile)
      await ouvrirLaFiche(page, vue.tactile)
      const dessus = await recouvrementsDe(page, 'itinerary-detail')
      expect(
        dessus,
        `fiche recouverte en gros texte à ${vue.nom} par ${JSON.stringify(dessus)}`,
      ).toEqual([])
    })
  })
}

/**
 * #570 (1) et #556 (3) : la feuille pleine montait au-dessus de l'en-tête —
 * sommet à y 28 pour un en-tête qui finit à 60, à 390 ; en gros texte, la
 * dernière ligne du slogan disparaissait. Sa hauteur se calculait sur la
 * mise en page entière, alors qu'elle est posée au-dessus de la barre
 * d'onglets. Aucun état des règles d'écran ne regardait l'en-tête.
 */
for (const vue of [
  { nom: 'téléphone', width: 390, height: 844 },
  { nom: 'point de rupture', width: 800, height: 900 },
] as const) {
  for (const gros of [false, true]) {
    test.describe(`feuille pleine — ${vue.nom}${gros ? ', gros texte' : ''}`, () => {
      test.use({ viewport: { width: vue.width, height: vue.height }, hasTouch: true })

      test('l’en-tête reste peint en entier', async ({ page }) => {
        await atteindre(page, 'zone chargée', true)
        if (gros) await activerLeGrosTexte(page, true)
        await ouvrirOnglet(page, 'carte')
        await amenerLaFeuille(page, 'pleine')
        await expect
          .poll(() => recouvrementsDuSelecteur(page, 'header'))
          .toEqual([])
      })
    })
  }
}

/**
 * #570 (2) : le chevron « ‹ » qui replie le panneau est collant et faisait
 * 44 × 44 sans fond. Ce qui défilait dessous restait visible à travers lui,
 * et c'est lui qui recevait le tap — `list-question-ok` peint à 30 % par lui,
 * `ref-submit` à 19 %, mesuré le 19/10 : taper un bouton visible repliait le
 * panneau. Un élément collant masque ce qui passe dessous ; il ne doit pas
 * le laisser voir.
 */
for (const largeur of [1024, 1280]) {
  test.describe(`chevron du panneau — ${String(largeur)} px`, () => {
    test.use({ viewport: { width: largeur, height: 800 } })

    test('le chevron ne laisse pas voir ce qu’il intercepte', async ({ page }) => {
      await atteindre(page, 'zone chargée', false)
      const chevron = page.getByTestId('panneau-replier')
      await expect(chevron).toBeVisible()
      const fond = await chevron.evaluate((e) => getComputedStyle(e).backgroundColor)
      // `rgba(…, 0)` ou `transparent` : on voit à travers.
      expect(fond).toMatch(/^rgb\(/)
    })
  })
}

/**
 * #570 (3) : en gros texte, au PC, « Enregistrer » tombait sous le bas
 * visible du panneau de tracé — 5 px peints sur 45 à 1 024, mesuré le
 * 19/10. Atteignable en faisant défiler, mais rien ne le disait, et c'est
 * la commande qui termine le tracé. `toBeVisible`, qui sert à prouver que
 * l'état est atteint, répond oui sur un bouton écrêté (§1bis).
 */
for (const largeur of [1024, 1280]) {
  test.describe(`tracé en gros texte — ${String(largeur)} px`, () => {
    test.use({ viewport: { width: largeur, height: 800 } })

    test('« Enregistrer » est peint sans faire défiler', async ({ page }) => {
      await atteindre(page, 'zone chargée', false)
      await activerLeGrosTexte(page, false)
      await page.getByTestId('custom-draw').click()
      await expect(page.getByTestId('route-drawer')).toBeVisible()
      await expect.poll(() => estAlEcran(page, 'route-drawer-save')).toBe(true)
    })
  })
}

/**
 * Ombres de défilement : « le bord annonce qu'il continue ».
 *
 * #570 (4) : le guide de premier lancement est coupé de 26 px à 390 × 844,
 * et seuls 193 px sur 396 se voient à 667 px de haut — sans que rien le
 * dise. Et la fiche, dont le commentaire décrit ces ombres depuis le 24/08,
 * les déclarait puis les effaçait trois lignes plus bas par un raccourci
 * `background` (trouvé le 21/10) : aucune ne s'est jamais peinte.
 */
test.describe('ombres de défilement — téléphone', () => {
  test.use({ viewport: { width: 390, height: 667 }, hasTouch: true })

  test('le corps du guide et la fiche annoncent qu’ils continuent', async ({
    page,
  }) => {
    const ombres = (sel: string) =>
      page.evaluate((s: string) => {
        const e = document.querySelector(s)
        if (!e) return 'absent'
        return (getComputedStyle(e).backgroundImage.match(/gradient/g) ?? []).length
      }, sel)
    await mockExternalNetwork(page)
    await page.goto('/')
    await expect(page.getByTestId('guide-etape-1')).toBeVisible()
    await expect.poll(() => ombres('[data-testid="guide-corps"]')).toBe(4)
    await fermerLeGuide(page)
    await atteindre(page, 'zone chargée', true)
    await ouvrirLaFiche(page, true)
    await expect.poll(() => ombres('[data-testid="itinerary-detail"]')).toBe(4)
  })
})
