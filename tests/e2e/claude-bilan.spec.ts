import { test, expect, type Page, type Request } from '@playwright/test'
import { buildGpx, estAlEcran, fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/**
 * Issue #673 — le bilan de saison écrit par Claude, avec la clé de chacun.
 *
 * La CI n'a pas de clé : l'API d'Anthropic est simulée ici, au format réel
 * d'une réponse de l'API Messages. Ce qui est éprouvé est le chemin entier :
 * la clé posée dans Réglages, la requête qui part (et ce qu'elle ne contient
 * **pas**), la vérification des nombres, et ce qui est montré ou retenu.
 *
 * Un essai avec une vraie clé, sur un vrai téléphone, reste à Cédric (§10).
 */
const CLE = 'sk-ant-essai-e2e'

function reponse(texte: string) {
  return {
    id: 'msg_e2e',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content: [{ type: 'text', text: texte }],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 1200, output_tokens: 250 },
  }
}

/** Simule l'API ; rend les requêtes reçues, pour lire ce qui est parti. */
async function simulerClaude(page: Page, texte: (corps: string) => string): Promise<Request[]> {
  const recues: Request[] = []
  await page.route('https://api.anthropic.com/**', async (route) => {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
    }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    recues.push(route.request())
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify(reponse(texte(route.request().postData() ?? ''))),
    })
  })
  return recues
}

async function importerTroisSorties(page: Page): Promise<void> {
  await page.getByTestId('gpx-input').setInputFiles(
    ['2026-05-10T08:00:00Z', '2026-06-14T08:00:00Z', '2026-06-21T08:00:00Z'].map((date, i) => ({
      name: `chez-mamie-${String(i)}.gpx`,
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(buildGpx(15 + i * 40, date), 'utf-8'),
    })),
  )
  await expect(page.getByTestId('history-totals')).toContainText('3 sorties', { timeout: 30_000 })
}

async function poserLaCle(page: Page, garder: boolean): Promise<void> {
  const reglages = page.getByTestId('reglage-claude')
  if ((await reglages.getAttribute('open')) === null) {
    await reglages.locator('summary').first().click()
  }
  await page.getByTestId('claude-cle').fill(CLE)
  if (garder) await page.getByTestId('claude-garder').check()
  await page.getByTestId('claude-poser').click()
  await expect(page.getByTestId('claude-etat')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
})

test('sans clé, rien ne part et le bilan dit comment l’activer', async ({ page }) => {
  const recues = await simulerClaude(page, () => 'jamais')
  await importerTroisSorties(page)
  await expect(page.getByTestId('bilan-sans-cle')).toBeVisible()
  await expect(page.getByTestId('bilan-demander')).toHaveCount(0)
  expect(recues).toHaveLength(0)
})

test('avec une clé, le bilan s’affiche, et ni trace ni nom de fichier ne part', async ({
  page,
}) => {
  // Claude répond avec les nombres qu'il a reçus : un texte vérifiable.
  const recues = await simulerClaude(page, (corps) => {
    const faits = JSON.parse(
      (JSON.parse(corps) as { messages: { content: string }[] }).messages[0].content.replace(
        /^[^{]*/,
        '',
      ),
    ) as { annee: number; sorties: number; km: number }
    return `En ${String(faits.annee)}, vous êtes sorti ${String(faits.sorties)} fois pour ${String(faits.km).replace('.', ',')} km.`
  })
  await importerTroisSorties(page)
  await poserLaCle(page, false)

  // Ce qui partira est montré avant l'envoi.
  await page.getByTestId('bilan-envoye').click()
  await expect(page.getByTestId('bilan-faits')).toContainText('"sorties": 3')

  await page.getByTestId('bilan-demander').click()
  await expect(page.getByTestId('bilan-texte')).toContainText('En 2026, vous êtes sorti 3 fois')
  await expect(page.getByTestId('bilan-texte')).toContainText('claude-opus-5-5')

  expect(recues).toHaveLength(1)
  const requete = recues[0]
  // Le SDK 1.8 (API 2026-10-21) porte la clé en « Authorization: Bearer ».
  expect(await requete.headerValue('authorization')).toBe(`Bearer ${CLE}`)
  const corps = requete.postData() ?? ''
  expect(corps).toContain('claude-opus-5-5')
  expect(corps).not.toMatch(/chez-mamie|\.gpx/)
  expect(corps).not.toMatch(/45\.4\d|4\.5\d{2}/)
  expect(corps).not.toMatch(/2026-0\d-\d\d/)

  // Non gardée : la clé n'est pas écrite sur l'appareil.
  expect(await page.evaluate(() => localStorage.getItem('sentiers.claude.cle'))).toBeNull()
})

test('un texte qui invente un nombre n’est pas affiché', async ({ page }) => {
  await simulerClaude(page, () => 'Une année record : 999 km et 42 sorties.')
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await page.getByTestId('bilan-demander').click()
  await expect(page.getByTestId('bilan-retenu')).toContainText('999')
  await expect(page.getByTestId('bilan-texte')).toHaveCount(0)
  await expect(page.getByText('Une année record')).toHaveCount(0)
})

test('gardée sur demande seulement, et oubliée d’un geste', async ({ page }) => {
  await simulerClaude(page, () => '')
  await poserLaCle(page, true)
  expect(await page.evaluate(() => localStorage.getItem('sentiers.claude.cle'))).toBe(CLE)
  await page.getByTestId('claude-oublier').click()
  await expect(page.getByTestId('claude-cle')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('sentiers.claude.cle'))).toBeNull()
})

/*
  Deuxième usage (#673) : le récit d'une sortie, depuis sa fiche. Même
  gardes — elles vivent dans RedactionClaude.tsx, une seule fois —, d'autres
  faits : longueur, dénivelé, mois, itinéraires publics avancés.
*/
test('le récit d’une sortie part sans nom de fichier ni jour, et s’affiche', async ({ page }) => {
  const recues = await simulerClaude(page, (corps) => {
    const faits = JSON.parse(
      (JSON.parse(corps) as { messages: { content: string }[] }).messages[0].content.replace(
        /^[^{]*/,
        '',
      ),
    ) as { mois: string; km: number }
    return `En ${faits.mois}, une sortie de ${String(faits.km).replace('.', ',')} km.`
  })
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await page.getByTestId('track-toggle-chez-mamie-1.gpx').click()
  await expect(page.getByTestId('recit-demander')).toBeVisible({ timeout: 15_000 })
  await page.getByTestId('recit-demander').click()
  await expect(page.getByTestId('recit-texte')).toContainText('En juin 2026, une sortie de')

  expect(recues).toHaveLength(1)
  const corps = recues[0].postData() ?? ''
  expect(corps).toMatch(/récit d’une sortie/)
  expect(corps).not.toMatch(/chez-mamie|\.gpx/)
  expect(corps).not.toMatch(/45\.4\d|4\.5\d{2}/)
  expect(corps).not.toMatch(/2026-06|14 juin/)
})

/*
  Troisième usage (#673) : une question. Claude ne voit pas les sorties ; il
  appelle un outil, que l'application exécute ici, et seul le résultat — des
  totaux — repart. L'API simulée joue les deux tours : un appel d'outil,
  puis une réponse qui reprend les nombres reçus.
*/
test('une question : Claude appelle un outil, seuls des totaux repartent', async ({ page }) => {
  const corps: string[] = []
  await page.route('https://api.anthropic.com/**', async (route) => {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
    }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    const recu = route.request().postData() ?? ''
    corps.push(recu)
    const premier = corps.length === 1
    const resultat = premier
      ? null
      : (JSON.parse(
          (JSON.parse(recu) as { messages: { content: { content?: string }[] | string }[] }).messages
            .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
            .find((b) => b.content !== undefined)?.content ?? '{}',
        ) as { sorties: number; km: number })
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'msg_q',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content: premier
          ? [{ type: 'tool_use', id: 'toolu_1', name: 'totaux', input: { annee: 2026, mois: 6 } }]
          : [
              {
                type: 'text',
                text: `En juin 2026, ${String(resultat?.sorties)} sorties pour ${String(resultat?.km).replace('.', ',')} km.`,
              },
            ],
        stop_reason: premier ? 'tool_use' : 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 900, output_tokens: 80 },
      }),
    })
  })
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await page.getByTestId('questions-champ').fill('Combien de sorties en juin 2026 ?')
  await page.getByTestId('questions-demander').click()
  await expect(page.getByTestId('questions-reponse')).toContainText('En juin 2026, 2 sorties pour')

  expect(corps).toHaveLength(2)
  // Le second tour porte le résultat calculé ici ; aucun des deux ne porte
  // de trace, de nom de fichier ni de jour.
  expect(corps[1]).toMatch(/tool_result/)
  expect(corps[1]).toMatch(/\\"sorties\\":2/)
  for (const c of corps) {
    expect(c).not.toMatch(/chez-mamie|\.gpx/)
    expect(c).not.toMatch(/45\.4\d|4\.5\d{2}/)
    expect(c).not.toMatch(/2026-06-\d\d/)
  }
  await page.getByTestId('questions-envoye').click()
  await expect(page.getByTestId('questions-faits')).toContainText('Combien de sorties en juin 2026')
})

/*
  Relecture adverse du 12/11 : une réponse coupée par la limite de longueur
  passait la vérification et s'affichait comme complète.
*/
test('une réponse coupée n’est pas affichée, et l’écran le dit', async ({ page }) => {
  await page.route('https://api.anthropic.com/**', async (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify({
        ...reponse('En 2026, vous êtes sorti 3 fois pour'),
        stop_reason: 'max_tokens',
      }),
    })
  })
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await page.getByTestId('bilan-demander').click()
  await expect(page.getByTestId('bilan-erreur')).toContainText('coupée')
  await expect(page.getByTestId('bilan-texte')).toHaveCount(0)
})

test('une réponse à une question devient caduque quand les sorties changent', async ({ page }) => {
  await simulerClaude(page, () => 'Voici votre réponse, sans nombre.')
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await page.getByTestId('questions-champ').fill('Où ai-je marché ?')
  await page.getByTestId('questions-demander').click()
  await expect(page.getByTestId('questions-reponse')).toBeVisible()
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'une-de-plus.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(400, '2026-07-01T08:00:00Z'), 'utf-8'),
  })
  await expect(page.getByTestId('questions-caduque')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('questions-reponse')).toHaveCount(0)
})

/*
  #724 — le plafond des demandes, compté dans le navigateur (Cédric, 02/12 :
  10 par heure, 30 par jour). Au-delà, **rien ne part** : la requête n'est
  même pas émise, et l'écran dit pourquoi et jusqu'à quand.
*/
async function demandesRecentes(page: Page, n: number): Promise<void> {
  await page.evaluate((n) => {
    const maintenant = Date.now()
    const demandes = Array.from({ length: n }, (_, i) => maintenant - (i + 1) * 60_000)
    localStorage.setItem('sentiers.claude.demandes', JSON.stringify(demandes))
  }, n)
}

test('au plafond de l’heure, rien ne part et l’écran dit jusqu’à quand', async ({ page }) => {
  const recues = await simulerClaude(page, () => 'Trois sorties cette saison.')
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await demandesRecentes(page, 10)
  await page.getByTestId('bilan-demander').click()
  await expect(page.getByTestId('bilan-erreur')).toContainText('Plafond atteint')
  await expect(page.getByTestId('bilan-erreur')).toContainText('Rien n’a été envoyé')
  expect(recues).toHaveLength(0)
})

test('sous le plafond, la demande part et compte', async ({ page }) => {
  const recues = await simulerClaude(page, () => 'Trois sorties cette saison.')
  await importerTroisSorties(page)
  await poserLaCle(page, false)
  await demandesRecentes(page, 9)
  await page.getByTestId('bilan-demander').click()
  await expect(page.getByTestId('bilan-texte')).toBeVisible()
  expect(recues).toHaveLength(1)
  const compte = await page.evaluate(
    () => (JSON.parse(localStorage.getItem('sentiers.claude.demandes') ?? '[]') as unknown[]).length,
  )
  expect(compte).toBe(10)
})

/*
  #762 : « votre clé… dans Réglages » ne menait nulle part — la section était
  repliée sous un autre titre, et absente en mode simple. Le téléphone et le
  mode simple sont les deux cas où le renvoi échouait.
*/
for (const mode of ['complet', 'simple'] as const) {
  for (const largeur of [390, 1280]) {
    test(`sans clé, le renvoi mène à la section Claude (${mode}, ${String(largeur)} px)`, async ({ page }) => {
      await importerTroisSorties(page)
      await page.setViewportSize({ width: largeur, height: 844 })
      if (largeur === 390) await page.getByTestId('onglet-reglages').click()
      await page.getByTestId(`mode-${mode}`).check()
      await expect(page.getByTestId('settings')).toHaveCount(mode === 'simple' ? 0 : 1)
      if (largeur === 390) await page.getByTestId('onglet-sorties').click()
      await page.getByTestId('track-toggle-chez-mamie-1.gpx').click()
      await page.getByTestId('recit-sans-cle').getByTestId('aller-reglage-claude').click()
      // Le titre et non le champ : à mi-hauteur, au téléphone, l'explication
      // qui précède la clé remplit la feuille.
      await expect.poll(() => estAlEcran(page, 'claude-title')).toBe(true)
      await expect(page.getByTestId('claude-cle')).toBeVisible()
      await expect(page.getByTestId('reglage-claude').locator('summary')).toBeFocused()
    })
  }
}

/*
  Quatrième usage : le guide de sortie. Claude cherche dans les itinéraires de
  la zone, puis propose ; l'API simulée joue les deux tours en reprenant ce
  que la recherche a rendu.
*/
test('le guide propose une sortie de la zone, et sa fiche s’ouvre', async ({ page }) => {
  const corps: string[] = []
  let raison = 'Elle répond à votre demande.'
  await page.route('https://api.anthropic.com/**', async (route) => {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
    }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    const recu = route.request().postData() ?? ''
    corps.push(recu)
    const bloc = (JSON.parse(recu) as { messages: { content: { content?: string }[] | string }[] }).messages
      .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
      .find((b) => b.content !== undefined)?.content
    const trouve = bloc ? (JSON.parse(bloc) as { itineraires: { id: number }[] }).itineraires[0] : null
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'msg_g',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content: trouve
          ? [{ type: 'tool_use', id: 'toolu_p', name: 'proposer_sorties', input: { propositions: [{ id: trouve.id, raison }] } }]
          : [{ type: 'tool_use', id: 'toolu_c', name: 'chercher_itineraires', input: {} }],
        stop_reason: 'tool_use',
        stop_sequence: null,
        usage: { input_tokens: 900, output_tokens: 80 },
      }),
    })
  })
  await poserLaCle(page, false)
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('guide-champ').fill('Une sortie pas encore faite')
  await page.getByTestId('guide-demander').click()
  await expect(page.getByTestId('guide-reponse')).toContainText(raison)
  expect(corps).toHaveLength(2)
  expect(corps.join('')).not.toMatch(/45\.4\d|4\.5\d{2}/)
  await page.getByTestId('guide-ouvrir').click()
  await expect(page.getByTestId('itinerary-card')).toBeVisible()

  // Un nombre qui ne vient pas de la recherche retient toute la réponse.
  raison = 'Comptez 987 km.'
  await page.getByTestId('guide-demander').click()
  await expect(page.getByTestId('guide-retenu')).toContainText('987')
  await expect(page.getByTestId('guide-reponse')).toHaveCount(0)
})
