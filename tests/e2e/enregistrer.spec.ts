import { test, expect, type Page } from "@playwright/test";
import {
  activerLeGrosTexte,
  mockExternalNetwork,
  fermerLeGuide,
  ouvrirOnglet,
  installerGeolocalisationPilotee,
  emettrePosition,
  suivisDePosition,
  pointsEnBase,
  estAlEcran,
} from "./helpers.ts";

/**
 * Issue #152 — Sentiers enregistre une sortie.
 *
 * Le seul problème existentiel du produit, d'après l'audit externe du
 * 20/08 : jusqu'ici, pour voir sa progression, il fallait enregistrer sa
 * sortie dans Strava ou Garmin, l'exporter et l'importer ici. La
 * proposition de valeur dépendait d'un concurrent.
 *
 * Ce fichier suit la boucle entière, du bouton « Démarrer » jusqu'à la
 * trace rangée avec les autres — et le chemin de traverse qui compte
 * autant : l'onglet tué en pleine randonnée.
 */

/** Sur le GR 7 de la fixture Pilat, en montant de dix mètres par pas. */
function pas(n: number) {
  return { lon: 4.505 + n * 0.001, lat: 45.4, altitude: 200 + n * 10 };
}

async function marcher(page: Page, jusqua: number, depuis = 1): Promise<void> {
  for (let n = depuis; n <= jusqua; n++) {
    await emettrePosition(page, pas(n));
  }
}

/**
 * Combien de lignes de trace ont été poussées dans la carte.
 *
 * On lit le témoin que `useMapSources` publie déjà, et non la source
 * MapLibre : le navigateur d'intégration n'a pas toujours WebGL, et
 * interroger la carte rendrait le test dépendant du fond de carte au lieu
 * des données.
 */
async function tracesSurLaCarte(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      (window as unknown as { __sentiersTrailStats?: { traces: number } })
        .__sentiersTrailStats?.traces ?? -1,
  );
}

async function ouvrir(page: Page): Promise<void> {
  await mockExternalNetwork(page);
  await installerGeolocalisationPilotee(page);
  await page.goto("/");
  await fermerLeGuide(page);
}

test("enregistrer une sortie, la mettre en pause, la terminer", async ({
  page,
}) => {
  await ouvrir(page);
  const listeDesTraces = page.getByTestId("tracks-list").getByRole("listitem");
  const tracesAvant = await listeDesTraces.count();
  // Un écran verrouillé suspend le GPS sur Android : c'est dit avant de
  // démarrer, là où l'on décide (#560). Peint, pas seulement présent.
  await page.getByTestId("sortie-ecran-allume").scrollIntoViewIfNeeded();
  await expect
    .poll(() => estAlEcran(page, "sortie-ecran-allume"))
    .toBe(true);

  await page.getByTestId("sortie-demarrer").click();
  // Les chiffres apparaissent avant la première position : la sortie a
  // commencé, et l'écran le dit plutôt que de rester vide.
  await expect(page.getByTestId("sortie-chiffres")).toBeVisible();
  await expect(page.getByTestId("sortie-attente")).toBeVisible();

  await marcher(page, 4);
  await expect(page.getByTestId("sortie-attente")).toHaveCount(0);
  // `toHaveText` et non `toContainText` : « 160 m » **contient** « 0 m ».
  // L'assertion d'origine passait pour la mauvaise raison, et ne s'est vue
  // que le jour où la distance s'est mise à s'afficher en mètres.
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");
  // Quatre pas de dix mètres, avec l'hystérésis de l'import : 30 m.
  await expect(page.getByTestId("sortie-denivele")).toHaveText("30 m");

  // La pause fige le chronomètre de marche.
  await page.getByTestId("sortie-pause").click();
  await expect(page.getByTestId("sortie-reprendre")).toBeVisible();
  const dureeALaPause = await page.getByTestId("sortie-duree").textContent();
  await page.waitForTimeout(2_500);
  expect(await page.getByTestId("sortie-duree").textContent()).toBe(
    dureeALaPause,
  );

  // Et une position reçue pendant la pause ne compte pas : le téléphone
  // continue d'émettre pendant qu'on boit un café.
  const distanceALaPause = await page
    .getByTestId("sortie-distance")
    .textContent();
  await emettrePosition(page, pas(40));
  await page.waitForTimeout(200);
  expect(await page.getByTestId("sortie-distance").textContent()).toBe(
    distanceALaPause,
  );

  await page.getByTestId("sortie-terminer").click();

  // La sortie est rangée avec les autres : à partir d'ici, c'est une trace
  // comme une autre — appariée, comptée, exportable.
  await expect(page.getByTestId("sortie-demarrer")).toBeVisible();
  await expect
    .poll(() => listeDesTraces.count(), { timeout: 15_000 })
    .toBe(tracesAvant + 1);
  await expect(listeDesTraces.last()).toContainText("Sortie enregistrée");
});

/**
 * Issue #560 — le tampon était vidé avant que la trace soit écrite. Un quota
 * plein au moment de « Terminer » perdait la sortie entière au rechargement,
 * sans un mot.
 *
 * L'échec est provoqué au plus près du disque : `put` sur le magasin
 * `tracks` lève l'erreur que lève un quota plein. Le tampon, lui, s'écrit
 * normalement.
 */
test("une sortie que le disque refuse est dite, et reproposée au rechargement", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Rappelée plus bas avec `apply`, sur le bon `this`.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (
        this.name === "tracks" &&
        sessionStorage.getItem("quota-plein") === "1"
      ) {
        throw new DOMException("quota (test)", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  });
  await ouvrir(page);
  await page.evaluate(() => {
    sessionStorage.setItem("quota-plein", "1");
  });
  await page.getByTestId("sortie-demarrer").click();
  await marcher(page, 4);
  await expect.poll(() => pointsEnBase(page), { timeout: 10_000 }).toBe(4);

  await page.getByTestId("sortie-terminer").click();
  await expect(page.getByTestId("sortie-demarrer")).toBeVisible();
  const alerte = page.getByTestId("sortie-erreur");
  await expect(alerte).toContainText("reproposée");
  await expect.poll(() => estAlEcran(page, "sortie-erreur")).toBe(true);
  // Le tampon est resté : c'est lui qui garde la sortie.
  expect(await pointsEnBase(page)).toBe(4);

  await page.evaluate(() => {
    sessionStorage.removeItem("quota-plein");
  });
  await page.reload();
  await fermerLeGuide(page);
  await expect(page.getByTestId("sortie-reprise")).toBeVisible({
    timeout: 15_000,
  });

  // Rangée cette fois, elle quitte le tampon.
  await page.getByTestId("sortie-terminer").click();
  await expect(page.getByTestId("sortie-demarrer")).toBeVisible();
  await expect(page.getByTestId("sortie-erreur")).toHaveCount(0);
  await expect.poll(() => pointsEnBase(page), { timeout: 10_000 }).toBe(0);
});

test("une sortie abandonnée ne laisse aucune trace", async ({ page }) => {
  await ouvrir(page);
  await expect(page.getByTestId("tracks-empty")).toBeVisible();

  await page.getByTestId("sortie-demarrer").click();
  await marcher(page, 3);
  // `toHaveText` et non `toContainText` : « 160 m » **contient** « 0 m ».
  // L'assertion d'origine passait pour la mauvaise raison, et ne s'est vue
  // que le jour où la distance s'est mise à s'afficher en mètres.
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");

  // Un appui à côté de « Terminer » jetait des heures de marche (#999).
  await page.getByTestId("sortie-abandonner").click();
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");
  await expect.poll(() => pointsEnBase(page), { timeout: 10_000 }).toBeGreaterThan(0);

  await page.getByTestId("sortie-abandonner-confirm").click();
  await expect(page.getByTestId("sortie-demarrer")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("tracks-empty")).toBeVisible();
});

test("un raccourci sur la carte démarre sans passer par l'onglet « Sorties » (sprint 3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page);

  // Sur « Carte », l'onglet actif par défaut en mobile, Enregistreur n'est
  // pas monté : il vit sous « Sorties », repliée dans la feuille.
  await expect(page.getByTestId("sortie-demarrer")).toHaveCount(0);

  await page.getByTestId("demarrer-rapide").click();

  // Démarrer bascule sur « Sorties » pour montrer ce qui vient de
  // commencer, sans qu'on ait eu à naviguer soi-même — et c'est bien peint,
  // pas seulement présent dans le DOM (§1bis).
  await expect
    .poll(() => estAlEcran(page, "sortie-chiffres"), { timeout: 15_000 })
    .toBe(true);
  await expect(page.getByTestId("onglet-sorties")).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Le raccourci disparaît : une sortie est en cours, le dupliquer
  // n'ajouterait rien à côté du bouton « Pause » déjà là.
  await expect(page.getByTestId("demarrer-rapide")).toHaveCount(0);
});

/**
 * Le cœur de la pierre 2, vu de l'utilisateur. Un rechargement est
 * exactement ce que subit un onglet que le navigateur a récupéré : le
 * tampon est en base, la mémoire a disparu.
 */
test("une sortie interrompue est retrouvée au rechargement, en pause", async ({
  page,
}) => {
  await ouvrir(page);
  await page.getByTestId("sortie-demarrer").click();
  await marcher(page, 4);
  // `toHaveText` et non `toContainText` : « 160 m » **contient** « 0 m ».
  // L'assertion d'origine passait pour la mauvaise raison, et ne s'est vue
  // que le jour où la distance s'est mise à s'afficher en mètres.
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");
  const distanceAvant = await page.getByTestId("sortie-distance").textContent();

  // On attend que les quatre points soient **sur le disque** : les chiffres
  // à l'écran bougent dès la mémoire, l'écriture suit dans sa file. Ce
  // test-ci porte sur la reprise, pas sur la latence d'écriture — et il
  // prouve du même coup que les points y arrivent vraiment.
  await expect.poll(() => pointsEnBase(page), { timeout: 10_000 }).toBe(4);

  await page.reload();
  await fermerLeGuide(page);

  await expect(page.getByTestId("sortie-reprise")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId("sortie-reprendre")).toBeVisible();
  expect(await page.getByTestId("sortie-distance").textContent()).toBe(
    distanceAvant,
  );

  // Elle se reprend, et ce qui suit s'ajoute à ce qui précède.
  await page.getByTestId("sortie-reprendre").click();
  await expect(page.getByTestId("sortie-pause")).toBeVisible();
  await expect(page.getByTestId("sortie-reprise")).toHaveCount(0);
  await marcher(page, 8, 5);
  await expect(page.getByTestId("sortie-distance")).not.toHaveText(
    distanceAvant ?? "",
  );
});

/**
 * **Un seul suivi de position pour deux usages.** La carte montre où l'on
 * est, l'enregistrement retient par où l'on est passé ; deux
 * `watchPosition` simultanés demanderaient deux fois la position haute
 * précision au système, et sur quatre heures c'est la batterie qui paie.
 *
 * Le corollaire compte autant : arrêter l'affichage de sa position ne doit
 * pas arrêter l'enregistrement.
 */
test("la carte et l’enregistrement se partagent un seul suivi GPS", async ({
  page,
}) => {
  await ouvrir(page);
  expect(await suivisDePosition(page)).toBe(0);

  await page.getByTestId("locate-toggle").click();
  expect(await suivisDePosition(page)).toBe(1);

  await page.getByTestId("sortie-demarrer").click();
  expect(await suivisDePosition(page)).toBe(1);

  // On range la position de la carte ; la sortie continue.
  await page.getByTestId("locate-toggle").click();
  expect(await suivisDePosition(page)).toBe(1);
  await marcher(page, 3);
  // `toHaveText` et non `toContainText` : « 160 m » **contient** « 0 m ».
  // L'assertion d'origine passait pour la mauvaise raison, et ne s'est vue
  // que le jour où la distance s'est mise à s'afficher en mètres.
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");

  // Et c'est la fin de la sortie qui referme le suivi.
  await page.getByTestId("sortie-terminer").click();
  await expect.poll(() => suivisDePosition(page), { timeout: 10_000 }).toBe(0);
});

/**
 * **Le parcours d'un téléphone**, celui pour lequel l'enregistrement
 * existe. Les quatre tests ci-dessus tournent à la largeur par défaut de
 * Playwright, où toutes les sections s'affichent en même temps ; sur un
 * téléphone, les onglets filtrent, et l'écran de marche vit sous
 * « Sorties ». La revue a trouvé le trou en essayant de cliquer
 * « Démarrer » à 390 px : le bouton n'était pas là.
 */
test.describe("sur un téléphone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("la sortie se démarre, se voit sur la carte, et se dit sur la barre", async ({
    page,
  }) => {
    await ouvrir(page);

    // Rien ne tourne : aucun témoin.
    await expect(page.getByTestId("temoin-sortie")).toHaveCount(0);

    await page.getByTestId("onglet-sorties").click();
    await page.getByTestId("sortie-demarrer").click();

    // Le témoin apparaît avant la première position : la sortie a commencé.
    await expect(page.getByTestId("temoin-sortie")).toHaveAttribute(
      "data-etat",
      "enregistrement",
    );

    await marcher(page, 5);
    // `toHaveText` et non `toContainText` : « 160 m » **contient** « 0 m ».
    // L'assertion d'origine passait pour la mauvaise raison, et ne s'est
    // vue que le jour où la distance s'est mise à s'afficher en mètres.
    await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");

    // On retourne à la carte : le témoin reste, c'est tout son objet.
    await page.getByTestId("onglet-carte").click();
    await expect(page.getByTestId("temoin-sortie")).toBeVisible();

    // Et la sortie se dessine pendant qu'on la marche : sans cela on
    // regarde une carte vide pendant deux heures.
    await expect
      .poll(() => tracesSurLaCarte(page), { timeout: 15_000 })
      .toBe(1);

    // La pause change le témoin sans le faire disparaître : c'est la sortie
    // en pause qu'on oublie, pas celle qui tourne.
    await page.getByTestId("onglet-sorties").click();
    await page.getByTestId("sortie-pause").click();
    await expect(page.getByTestId("temoin-sortie")).toHaveAttribute(
      "data-etat",
      "pause",
    );
    // Le tracé reste : ce qui est marché l'a bien été.
    expect(await tracesSurLaCarte(page)).toBe(1);

    // Terminée, la sortie devient une trace : toujours une ligne, plus de
    // témoin. Une sortie dessinée deux fois serait une sortie fausse.
    await page.getByTestId("sortie-terminer").click();
    await expect(page.getByTestId("temoin-sortie")).toHaveCount(0);
    await expect
      .poll(() => tracesSurLaCarte(page), { timeout: 15_000 })
      .toBe(1);
  });
});

/**
 * La poignée de la feuille est la seule ligne toujours visible au-dessus de
 * la barre d'onglets quand on regarde la carte. Pendant une sortie, c'est
 * là que doit se lire la distance — sans déplier la feuille, sans changer
 * d'onglet. La feuille de route le demande en toutes lettres : « rien qui
 * demande de sortir le téléphone toutes les deux minutes ».
 */
test.describe("la poignée pendant une sortie", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("la poignée annonce la sortie, puis ses chiffres", async ({ page }) => {
    await ouvrir(page);
    const poignee = page.getByTestId("sheet-handle-texte");
    await expect(poignee).toHaveText("Zones, sorties et réglages");

    await page.getByTestId("onglet-sorties").click();
    await page.getByTestId("sortie-demarrer").click();

    // Avant la première position, elle dit ce qui est vrai — et pas un zéro.
    await expect(poignee).toHaveText("Sortie en cours");

    await marcher(page, 5);
    await expect(poignee).toContainText(/\d/);
    await expect(poignee).not.toHaveText("Sortie en cours");
    await expect(poignee).not.toHaveText("Zones, sorties et réglages");

    // Et elle rend la place une fois la sortie rangée.
    await page.getByTestId("sortie-terminer").click();
    await expect(poignee).not.toHaveText("Sortie en cours");
    await expect
      .poll(() => poignee.textContent(), { timeout: 15_000 })
      .toMatch(/de la zone|Zones, sorties et réglages/);
  });
});

/**
 * Sur grand écran, panneau replié, rien ne disait qu'une sortie
 * s'enregistrait : la barre d'onglets, qui porte le témoin sur téléphone,
 * n'existe pas à cette largeur. Le bouton qui rend le panneau porte déjà la
 * même phrase que la poignée, « pour la même raison » disait son
 * commentaire — c'est maintenant le même composant.
 */
test.describe('sur grand écran, panneau replié', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('le bouton qui rend le panneau annonce la sortie en cours', async ({
    page,
  }) => {
    await ouvrir(page)
    await page.getByTestId('sortie-demarrer').click()
    await marcher(page, 5)
    await expect(page.getByTestId('sortie-distance')).not.toHaveText('0 m')

    await page.getByTestId('panneau-replier').click()
    const bouton = page.getByTestId('panneau-rendre-texte')
    await expect(bouton).toBeVisible()
    await expect(bouton).not.toHaveText('Zones, sorties et réglages')
    await expect(bouton).toContainText(/\d/)
  })
})

/**
 * Issue #172 — une démonstration doit rester visiblement une démonstration,
 * et ne jamais rien écrire en base.
 *
 * L'import d'un fichier quitte la démonstration depuis #172 : « la
 * démonstration s'efface au premier vrai fichier ». Démarrer une sortie est
 * le geste le plus réel qui soit — il enregistre une position toutes les
 * quelques secondes — et il ne le faisait pas. On se retrouvait avec une
 * vraie trace rangée à côté de trois sorties fictives, dans le même
 * pourcentage.
 */
test('démarrer une sortie quitte la démonstration', async ({ page }) => {
  await mockExternalNetwork(page)
  await installerGeolocalisationPilotee(page)
  // Les boucles locales sont servies en doublure, comme dans
  // `demonstration.spec.ts` : le jeu réel pèse 568 ko et
  // `mockExternalNetwork` le coupe.
  await page.route('**/data/boucles-metropole-lyon.json', (route) =>
    route.fulfill({
      json: {
        type: 'FeatureCollection',
        features: [1, 2, 3].map((gid) => ({
          type: 'Feature',
          properties: { gid, nom: `Boucle ${String(gid)}`, commune_depart: 'Lyon' },
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              Array.from({ length: 30 }, (_, i) => [
                4.8 + i * 0.001,
                45.7 + gid * 0.02,
              ]),
            ],
          },
        })),
      },
    }),
  )
  await page.goto('/')

  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 15_000 })
  const listeDesTraces = page.getByTestId('tracks-list').getByRole('listitem')
  await expect.poll(() => listeDesTraces.count()).toBeGreaterThan(0)

  await page.getByTestId('sortie-demarrer').click()

  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
  // Les sorties fictives sont parties : ce qui reste sera compté avec la
  // vraie sortie, et il ne doit rien y avoir d'inventé dedans.
  await expect.poll(() => listeDesTraces.count(), { timeout: 15_000 }).toBe(0)

  await marcher(page, 4)
  await page.getByTestId('sortie-terminer').click()
  await expect.poll(() => listeDesTraces.count(), { timeout: 15_000 }).toBe(1)
  await expect(listeDesTraces.first()).toContainText('Sortie enregistrée')
})

/**
 * Issue #500 — un chiffre vide dit pourquoi il est vide.
 *
 * Retour de Cédric, 04/09, sur son téléphone : « j'ai bien la durée qui
 * s'affiche ; par contre la distance et le dénivelé ne sont pas affichés ».
 * Ils l'étaient — à `0 m` et `—`. Les deux causes possibles (l'appareil ne
 * donne aucune altitude / rien n'a bougé) ne se distinguaient d'aucune
 * façon à l'écran, et un tiret muet se lit comme une panne.
 *
 * On mesure ce qui est **peint**, pas ce qui est dans le DOM (§1bis).
 */
test("un appareil sans altitude le dit, au lieu d'un tiret muet (#500)", async ({
  page,
}) => {
  await ouvrir(page);
  await page.getByTestId("sortie-demarrer").click();

  // Deux positions qui s'écartent, sans aucune altitude : c'est le cas du
  // téléphone qui géolocalise par le réseau plutôt que par le GNSS.
  await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: null });
  await emettrePosition(page, { lon: 4.506, lat: 45.4, altitude: null });

  // La distance, elle, est mesurée : on ne doit donc rien expliquer d'elle.
  await expect(page.getByTestId("sortie-distance")).not.toHaveText("0 m");
  await expect(page.getByTestId("sortie-distance-pourquoi")).toHaveCount(0);

  const dit = page.getByTestId("sortie-denivele-pourquoi");
  await expect(dit).toContainText("altitude");
  await dit.scrollIntoViewIfNeeded();
  await expect
    .poll(() => estAlEcran(page, "sortie-denivele-pourquoi"), {
      timeout: 5_000,
    })
    .toBe(true);
});

test("des positions qui ne s'écartent pas le disent, plutôt qu'un zéro nu (#500)", async ({
  page,
}) => {
  await ouvrir(page);
  await page.getByTestId("sortie-demarrer").click();

  // Trois relevés au même endroit, avec altitude : le GPS parle, mais on
  // n'a pas marché. Le dénivelé est mesuré (plat), donc rien à en dire.
  for (let n = 0; n < 3; n++) {
    await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: 200 });
  }

  await expect(page.getByTestId("sortie-distance")).toHaveText("0 m");
  const dit = page.getByTestId("sortie-distance-pourquoi");
  await expect(dit).toContainText("déplacement");
  await expect(page.getByTestId("sortie-denivele-pourquoi")).toHaveCount(0);

  await dit.scrollIntoViewIfNeeded();
  await expect
    .poll(() => estAlEcran(page, "sortie-distance-pourquoi"), {
      timeout: 5_000,
    })
    .toBe(true);
});

/**
 * Issue #502 — un profil altimétrique pour la sortie en cours.
 *
 * Deux causes possibles pour un profil absent, et elles ne se corrigent
 * pas pareil : aucune altitude reçue (dénivelé déjà expliqué par #500), ou
 * simplement pas encore deux positions. Ce test vise le cas positif — un
 * profil qui existe et s'allonge — et le cas où l'altitude manque, pour
 * vérifier qu'on ne dessine pas une ligne plate à zéro à sa place.
 */
test("un profil apparaît à la deuxième position, et s'allonge avec la marche (#502)", async ({
  page,
}) => {
  await ouvrir(page);
  await page.getByTestId("sortie-demarrer").click();

  await emettrePosition(page, pas(1));
  await expect(page.getByTestId("sortie-profil")).toHaveCount(0);

  await emettrePosition(page, pas(2));
  const profil = page.getByTestId("sortie-profil");
  await expect(profil).toBeVisible();
  const chart = profil.getByTestId("elevation-chart");
  await expect(chart).toBeVisible();
  const premiereEtiquette = await chart.getAttribute("aria-label");

  await marcher(page, 10, 3);
  await expect
    .poll(async () => chart.getAttribute("aria-label"))
    .not.toBe(premiereEtiquette);
});

test("aucune altitude reçue : pas de profil, plutôt qu'une ligne plate à zéro (#502)", async ({
  page,
}) => {
  await ouvrir(page);
  await page.getByTestId("sortie-demarrer").click();

  await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: null });
  await emettrePosition(page, { lon: 4.506, lat: 45.4, altitude: null });

  await expect(page.getByTestId("sortie-denivele-pourquoi")).toContainText(
    "altitude",
  );
  await expect(page.getByTestId("sortie-profil")).toHaveCount(0);
});

/**
 * Issue #1003 — chaque point refusé par le disque l'était sans un mot, et la
 * fin de la sortie promettait de la reproposer. `add` et `put` lèvent ici ce
 * que lève un quota plein, pour la sortie comme pour la trace.
 */
test("stockage plein en pleine sortie : c'est dit pendant la marche, et rien n'est promis (#1003)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const nom of ["add", "put"] as const) {
      // Rappelée plus bas avec `apply`, sur le bon `this`.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const vraie = IDBObjectStore.prototype[nom];
      IDBObjectStore.prototype[nom] = function (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore["put"]>
      ) {
        if (/^(tracks|enregistrement)/.test(this.name)) {
          throw new DOMException("quota (test)", "QuotaExceededError");
        }
        return vraie.apply(this, args);
      };
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await mockExternalNetwork(page);
  await installerGeolocalisationPilotee(page);
  await page.goto("/");
  await fermerLeGuide(page);
  await page.getByTestId("demarrer-rapide").click();
  await marcher(page, 4);
  await expect
    .poll(() => estAlEcran(page, "sortie-disque-plein"), { timeout: 10_000 })
    .toBe(true);
  // Et la poignée le dit, seule visible sous les autres onglets (#1013).
  await ouvrirOnglet(page, "carte");
  await expect(page.getByTestId("sheet-handle-texte")).toHaveText(/Stockage plein/);
  await ouvrirOnglet(page, "sorties");

  await page.getByTestId("sortie-terminer").click();
  const alerte = page.getByTestId("sortie-erreur");
  await expect(alerte).toContainText("exportez-la en GPX");
  await expect(alerte).not.toContainText("reproposée");
  await expect.poll(() => estAlEcran(page, "sortie-erreur")).toBe(true);
  await expect(page.getByTestId("sortie-disque-plein")).toHaveCount(0);
});

test.describe("la sortie retrouvée en pause se voit dès l'ouverture (#1002)", () => {
  // Le message n'était que sous « Sorties », et le guide couvrait l'écran :
  // on rangeait le téléphone en croyant que la marche s'enregistrait.
  for (const vue of [
    { nom: "au téléphone", width: 390, height: 844, replie: false },
    { nom: "au téléphone, en gros texte", width: 390, height: 844, replie: false, gros: true },
    { nom: "au bureau, panneau replié", width: 1280, height: 800, replie: true },
  ]) {
    test(vue.nom, async ({ page }) => {
      await page.setViewportSize({ width: vue.width, height: vue.height });
      await mockExternalNetwork(page);
      await installerGeolocalisationPilotee(page);
      await page.goto("/");
      await fermerLeGuide(page);
      if (vue.gros) await activerLeGrosTexte(page, true);
      if (vue.replie) await page.getByTestId("panneau-replier").click();
      await page.getByTestId("demarrer-rapide").click();
      await marcher(page, 4);
      await expect.poll(() => pointsEnBase(page), { timeout: 10_000 }).toBe(4);
      // Comme si le guide n'avait jamais été fermé : c'est lui qui couvrait.
      const cles = await page.evaluate(() => {
        const trouvees = Object.keys(localStorage).filter((c) => c.includes("guideFerme"));
        for (const c of trouvees) localStorage.removeItem(c);
        return trouvees.length;
      });
      expect(cles).toBe(1);

      // Rien n'est touché après l'ouverture : c'est ce que voit qui rouvre.
      await page.reload();
      await expect
        .poll(() => estAlEcran(page, "sortie-reprise"), { timeout: 15_000 })
        .toBe(true);
      await expect.poll(() => estAlEcran(page, "sortie-reprendre")).toBe(true);
      await expect(page.getByTestId("guide-dialogue")).toHaveCount(0);
      // Et pas de bouton de repli qui ne ferait rien (#1012).
      await expect(page.getByTestId("panneau-replier")).toHaveCount(0);
      await expect(page.getByTestId("onboarding-rouvrir")).toHaveCount(0);
    });
  }
});
