/// <reference types="vitest/config" />
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { poserLaPolitique } from './src/lib/baliseDePolitique.ts'
import { viderLaSortie } from './src/lib/viderLaSortie.ts'
import { atteintsStatiquement, estLeSdkClaude } from './src/lib/horsPrecache.ts'
import { NOUVEAUTES, VERSION } from './src/core/version.ts'

/**
 * Inscrit la liste des fichiers construits dans public/sw.js, dont les noms
 * sont hachés et donc inconnus à l'écriture. Sans cette liste, la première
 * visite ne met rien en cache : le service worker ne contrôle pas encore la
 * page au moment où elle charge ses scripts, et l'application serait vide au
 * premier lancement hors connexion.
 *
 * Les données de zone (public/data) sont exclues — elles ne concernent
 * qu'un territoire, et pèsent plus lourd que l'application —, **sauf** les
 * boucles de la Métropole, précachées plus bas pour la démonstration et le
 * Rhône hors ligne. Ce commentaire disait « volontairement exclues » sans
 * l'exception (#571).
 */
/**
 * Les blocs du SDK d'Anthropic, à laisser hors du précache (#673), et la
 * garde qui refuse la construction si la page les importe statiquement :
 * hors connexion, elle ne démarrerait plus (mesuré par la CI le 12/11).
 * Le pourquoi complet est dans `src/lib/horsPrecache.ts`.
 */
async function blocsHorsPrecache(dist: string, assets: readonly string[]): Promise<Set<string>> {
  const contenus = new Map<string, string>()
  for (const nom of assets.filter((n) => n.endsWith('.js'))) {
    contenus.set(nom, await readFile(path.join(dist, 'assets', nom), 'utf-8'))
  }
  const ecartes = new Set(
    [...contenus].filter(([, contenu]) => estLeSdkClaude(contenu)).map(([nom]) => nom),
  )
  const page = await readFile(path.join(dist, 'index.html'), 'utf-8')
  const entrees = [...page.matchAll(/\.\/assets\/([\w.-]+\.js)/g)].map((m) => m[1])
  const atteints = atteintsStatiquement(entrees, (nom) => contenus.get(nom) ?? null)
  const fautifs = [...ecartes].filter((nom) => atteints.has(nom))
  if (fautifs.length > 0) {
    throw new Error(
      `Le SDK d'Anthropic (${fautifs.join(', ')}) est importé statiquement par la page : ` +
        'hors précache, l’application ne démarrerait plus hors connexion (#673).',
    )
  }
  return ecartes
}

function precacheServiceWorker(): Plugin {
  return {
    name: 'sentiers-precache-sw',
    apply: 'build',
    async closeBundle() {
      const dist = path.resolve('dist')
      const swPath = path.join(dist, 'sw.js')
      const assets = await readdir(path.join(dist, 'assets')).catch(() => [])
      const ecartes = await blocsHorsPrecache(dist, assets)
      // Ce que le bandeau de mise à jour annonce : lu sur la version
      // **servie**, que la page encore ouverte ne connaît pas.
      await writeFile(
        path.join(dist, 'version.json'),
        JSON.stringify({ version: VERSION, nouveautes: NOUVEAUTES }),
      )
      const fichiers = [
        './',
        './index.html',
        // La page « pourquoi » est servie telle quelle, hors du bundle : sans
        // elle ici, le lien de l'en-tête retomberait sur l'application hors
        // connexion (le secours de navigation, cf. public/sw.js).
        './pourquoi.html',
        // Pas `og-image.png` : elle n'est lue que par les réseaux sociaux.
        './manifest.webmanifest',
        './version.json',
        './icon.svg',
        './icon-192.png',
        './icon-512.png',
        // Boucles locales open data. Elles servent la démonstration du
        // premier lancement et les zones du Rhône : sans elles ici, une
        // application installée les perdait hors ligne, alors que c'est
        // précisément dehors qu'on en a besoin (revue globale du cycle 2).
        './data/boucles-metropole-lyon.json',
        // Les contours des zones (#296) : la recherche de l'historique par
        // lieu doit marcher hors ligne comme le reste de l'historique.
        './data/contours-de-zone.json',
        ...assets.filter((nom) => !ecartes.has(nom)).map((nom) => `./assets/${nom}`),
      ]
      /*
        L'empreinte de la construction (issue #370).

        Dérivée des **noms hachés** eux-mêmes, et non d'un horodatage : ce
        sont eux qui changent quand le contenu change, et eux seuls. Une
        reconstruction à l'identique rend donc la même empreinte, et
        l'`activate` du service worker ne purge rien — on ne jette pas le
        hors-ligne de quelqu'un pour un build à vide.

        Douze caractères : de quoi rendre une collision hors de portée sans
        allonger un nom de cache que personne ne lit.
      */
      const empreinte = createHash('sha256')
        .update([...assets].sort().join('\n'))
        .digest('hex')
        .slice(0, 12)

      const source = await readFile(swPath, 'utf-8')
      const reecrit = source
        .replace(
          'self.__PRECACHE__ = []',
          `self.__PRECACHE__ = ${JSON.stringify(fichiers)}`,
        )
        .replace("const EMPREINTE = '__EMPREINTE__'", `const EMPREINTE = '${empreinte}'`)

      /*
        Bruyant plutôt que silencieux : si l'un des deux marqueurs disparaît
        de `public/sw.js`, la construction doit échouer ici. Un service worker
        livré avec `__EMPREINTE__` littérale ne purgerait plus jamais rien, et
        rien à l'écran ne le dirait — c'est le défaut qu'on vient de corriger,
        reconstitué en silence (§6quater).
      */
      if (reecrit.includes('__EMPREINTE__') || reecrit.includes('__PRECACHE__ = []')) {
        throw new Error(
          'sentiers-precache-sw : un marqueur de public/sw.js n’a pas été' +
            ' remplacé. Le service worker livré serait inerte.',
        )
      }

      await writeFile(swPath, reecrit)
    },
  }
}

/**
 * La politique de sécurité de contenu, lue là où elle est écrite.
 *
 * `deploy/csp.conf` est la source unique : nginx l'inclut en production, et
 * le serveur de prévisualisation la sert ici. Les tests de bout en bout
 * tournent donc contre la politique **réelle** — une politique éprouvée
 * seulement en production est une politique éprouvée par les gens.
 *
 * La lecture est synchrone et volontairement bruyante : si le fichier
 * manque ou si sa forme change, la configuration doit échouer au démarrage
 * plutôt que de servir en silence une page sans politique. Un garde-fou
 * qu'on ne remarque pas quand il tombe ne garde rien (CLAUDE.md §6quater).
 */
function politiqueDeSecurite(): string {
  const brut = readFileSync(path.resolve('deploy/csp.conf'), 'utf8')
  const trouve = /^set \$csp "([^"]+)";/m.exec(brut)
  if (!trouve?.[1]) {
    throw new Error(
      'deploy/csp.conf : directive `set $csp "…";` introuvable. ' +
        'La prévisualisation servirait une page sans politique de sécurité, ' +
        'et les tests de bout en bout ne la vérifieraient plus.',
    )
  }
  return trouve[1]
}

/**
 * Les directives qu'une balise `<meta http-equiv>` ne peut pas porter.
 *
 * La spécification les ignore en balise — elles n'ont de sens que dans un
 * en-tête HTTP. Les y laisser produirait un avertissement dans la console à
 * chaque chargement, et surtout ferait croire qu'elles s'appliquent.
 */
const IGNOREES_EN_BALISE = ['frame-ancestors', 'report-uri', 'sandbox']

/**
 * La politique telle qu'une balise peut la porter (issue #375).
 *
 * ## Pourquoi une balise
 *
 * `deploy/csp.conf` est soigné, gardé dans les deux sens par
 * `tests/unit/csp.test.ts`, et les tests de bout en bout tournent sous lui.
 * Et pourtant, sur `opaland.github.io`, `curl` ne rendait **ni en-tête ni
 * balise** : tout ce travail protégeait le serveur de prévisualisation et
 * une image conteneur que rien ne déploie.
 *
 * Le dépôt en avait tiré « Pages ne laisse poser aucun en-tête, donc rien à
 * faire ». C'est vrai **des en-têtes**. Une balise `<meta http-equiv>` n'en
 * est pas un, et elle couvre `connect-src` — précisément la directive qui
 * porte la promesse du produit.
 *
 * ## Ce qu'elle ne couvre pas, et qu'il faut dire
 *
 * `frame-ancestors 'none'` reste servi par nginx et **ne l'est pas** sur
 * Pages : une balise ne peut pas l'exprimer. C'est une vraie perte, pas un
 * détail — le déménagement vers un vrai serveur garde donc sa raison d'être.
 *
 * ## Dérivée, jamais recopiée
 *
 * Même source que l'en-tête de prévisualisation, à trois directives près.
 * Recopier la politique ici aurait créé la jumelle que quatre instances de
 * #367 viennent de coûter (§4ter).
 */
function politiquePourBalise(): string {
  const gardees = politiqueDeSecurite()
    .split(';')
    .map((directive) => directive.trim())
    .filter(
      (directive) =>
        directive !== '' &&
        !IGNOREES_EN_BALISE.includes(directive.split(/\s+/)[0] ?? ''),
    )

  if (gardees.length === 0) {
    throw new Error(
      'deploy/csp.conf : il ne reste aucune directive après avoir retiré ' +
        "celles qu'une balise ignore. La page serait servie sans politique.",
    )
  }
  return gardees.join('; ')
}

/**
 * Pose la politique dans `index.html`, à la place que le navigateur exige :
 * **avant tout ce qu'elle doit gouverner**. Une balise posée après un script
 * ne s'applique pas à lui.
 */
function baliseDeLaPolitique(): string {
  return `<meta http-equiv="Content-Security-Policy" content="${politiquePourBalise()}" />`
}

/*
  La pose vit dans `src/lib/baliseDePolitique.ts` : c'est une fonction pure,
  donc éprouvable, et elle **remplace** au lieu d'ajouter depuis #420. Ce qui
  reste ici est ce qui ne se teste pas ainsi — la lecture de `deploy/csp.conf`
  et la composition de la balise.
*/
function poser(html: string, quoi: string): string {
  return poserLaPolitique(html, baliseDeLaPolitique(), quoi)
}

/** Vide `dist/` avant chaque construction : voir `src/lib/viderLaSortie.ts`. */
function viderDist(): Plugin {
  return {
    name: 'sentiers-vider-dist',
    apply: 'build',
    async buildStart() {
      await viderLaSortie(path.resolve('dist'))
    },
  }
}

function politiqueDansLaPage(): Plugin {
  return {
    name: 'sentiers-csp-balise',
    transformIndexHtml: {
      order: 'pre',
      handler: (html: string) => poser(html, 'index.html'),
    },
    /*
      `pourquoi.html` est servie **telle quelle** depuis `public/` : Vite ne
      la transforme pas, `transformIndexHtml` ne la voit jamais. Elle serait
      donc restée sans politique pendant que l'application en gagnait une.

      C'est le §3 dans sa forme la plus banale — la surface qu'une correction
      oublie — et c'est le test de bout en bout qui l'a trouvée, pas la
      relecture. Elle est traitée ici plutôt que dans un second greffon : une
      question, un endroit (§4ter).
    */
    async closeBundle() {
      const chemin = path.resolve('dist/pourquoi.html')
      const html = await readFile(chemin, 'utf-8')
      await writeFile(chemin, poser(html, 'pourquoi.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [viderDist(), react(), precacheServiceWorker(), politiqueDansLaPage()],
  base: './',
  /*
    Les mêmes en-têtes qu'en production, sur le serveur de prévisualisation.

    C'est lui que Playwright interroge : sans cette ligne, les tests de bout
    en bout tourneraient contre une page sans politique, et la première fois
    que quelqu'un l'éprouverait serait en production.
  */
  preview: {
    headers: { 'Content-Security-Policy': politiqueDeSecurite() },
  },
  build: {
    // maplibre-gl pèse ~900 kB minifié à lui seul : seuil relevé en
    // connaissance de cause plutôt qu'un warning permanent.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    /*
      Le réseau coupé pour toute la suite (#456). Un test qui part sur
      Overpass mesure ce que la machine veut bien faire : localement `fetch`
      échoue vite et la porte est verte, sur le runner il attend et dépasse
      le délai. La coupure vaut par défaut, y compris pour les fichiers qu'on
      n'a pas encore écrits — `tests/unit/reseauCoupe.test.ts` garde cette
      ligne elle-même.
    */
    setupFiles: ['tests/unit/reseauCoupe.ts'],
    passWithNoTests: true,
    // Sans cela, un import `?raw` d'une feuille de style rend une chaîne
    // vide : le test qui compare la palette CSS aux constantes JavaScript
    // passerait sans rien vérifier.
    css: true,
    coverage: {
      provider: 'v8',
      /*
        `src/store/**` et `src/lib/**` s'y ajoutent pour que `npm run ports`
        ait une carte d'appels à lire (#489) : sans elle, la garde des ports
        de dépendance n'a rien à interroger. `src/lib` y est parce qu'un port
        peut désigner une fonction qui y vit — `telecharger: downloadBlob`
        vient de `src/lib/download.ts`, et la garde l'a signalé plutôt que de
        le sauter.
      */
      include: ['src/core/**', 'src/store/**', 'src/lib/**'],
      /*
        Un seuil par domaine, et non un seul sur leur moyenne (#495).

        L'élargissement ci-dessus a d'abord gardé les quatre seuils globaux.
        Je les avais mesurés — 95,98 % d'instructions, 91,62 % de branches,
        95,57 % de fonctions, 97,19 % de lignes — et j'en avais conclu qu'il
        n'y avait rien à décider. C'était mesurer la bonne chose et en tirer
        la mauvaise conclusion : la revue du lot a montré que la moyenne
        cachait **quatre métriques sur douze sous 90 %**, dont les fonctions
        de `src/lib` à 73,91 %, noyées dans les 3 219 instructions de
        `src/core`. Et `src/core`, lui, n'était plus tenu séparément : il
        pouvait tomber de cinq points sans que rien ne bouge.

        Ce que chaque barre vaut, et pourquoi :

        - **`src/core` retrouve ses 90 %**, qui n'ont jamais été discutés et
          que ses quatre chiffres dépassent largement ;
        - **`src/store` et `src/lib` reçoivent un cliquet posé à leur mesure
          du 03/09**, arrondie au dixième inférieur. Ce ne sont pas des
          seuils inventés — le §2 l'interdirait — mais l'état constaté, figé
          pour qu'il ne recule pas. Poser 90 % les rendrait rouges le jour
          même, ce qui reviendrait à livrer une porte cassée ou à désactiver
          la mesure ; un cliquet est vrai tout de suite et se relève.

        Le cliquet n'est pas une cible. Chaque sprint qui touche ces deux
        domaines doit le remonter, et le jour où il atteint 90 il disparaît.
      */
      thresholds: {
        'src/core/**': {
          lines: 90,
          functions: 90,
          branches: 90,
          statements: 90,
        },
        'src/store/**': {
          lines: 94,
          functions: 91,
          branches: 86.5,
          statements: 93,
        },
        'src/lib/**': {
          lines: 85.9,
          functions: 73.9,
          branches: 89,
          statements: 86.8,
        },
      },
    },
  },
})
