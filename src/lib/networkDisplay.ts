import type { Network } from '../core/types.ts'

/**
 * Couleur de balisage par réseau, pour la carte et la légende.
 *
 * Ces valeurs sont forcément dupliquées avec les variables de src/index.css :
 * MapLibre ne lit pas les propriétés personnalisées CSS, et une feuille de
 * style ne lit pas une constante JavaScript. tests/unit/couleurs.test.ts
 * empêche les deux listes de diverger — une balise et un tracé de couleurs
 * différentes ne se remarquent qu'au moment où l'on compare, donc jamais.
 */
export const NETWORK_COLORS: Record<Network, string> = {
  GR: '#c8102e',
  GRP: '#b34a08',
  PR: '#d9a400',
  /*
    Itinéraire international (issue #335) : un bleu profond.

    C'est un seuil de **présentation** — il ne change rien à ce qui est
    calculé — donc il se tranche au jugement, à condition d'écrire les pistes
    envisagées et écartées (CLAUDE.md §2) :

    - **ranger `iwn` dans `GR`** : la piste évidente, et interdite. Le texte
      du GR promet « balisés blanc et rouge » — vrai pour un GR de
      Compostelle en France, faux pour un tronçon de Via Alpina en Slovénie.
      Nous affirmerions un balisage que nous n'avons pas lu, ce qui est
      l'erreur du #284 refaite dans l'autre sens ;
    - **une famille de rouge** : le meilleur candidat mesuré hors du bleu
      (#cb3b63, ΔE 26,8). Écarté au jugement : le rouge est la famille du GR
      sur le terrain, et deux rouges voisins diraient une parenté qui
      n'existe pas dans la taxonomie ;
    - **un vert** (#00833f, ΔE 25,0) : tenable, mais son écart en vision
      deutéranope tombe à 25,3 là où le bleu tient 55,0. #360 dit que la
      paire GR/GRP s'effondre déjà pour un homme sur douze ; ajouter une
      couleur qui ne tient que de justesse aurait été empiler.

    **Le bleu, lui, a un référent réel** : les chemins européens se balisent
    en bleu — la coquille de Compostelle est jaune sur fond bleu, et les deux
    relations `iwn` mesurées le 29/08 portent `blue:blue:shell_modern` et
    `red:red:white_crest`. Aucune fédération française ne balise en bleu :
    la couleur ne prétend donc à aucune famille.

    Ce qu'elle coûte, dit franchement : c'est le quatrième bleu de la carte,
    après le bleu-vert des boucles locales, le bleu de la position et le
    bleu des points d'eau. Les trois sont à ΔE 26 ou plus, et seul le
    premier est un trait — les deux autres sont des points. Mais une famille
    chargée reste une famille chargée, et ça ne se mesure pas.

    La valeur est mesurée, pas choisie à l'œil :

      blanc sur #1747b8 → 7,99:1   (WCAG 1.4.3 AA en demande 4,5)
      #1747b8 sur le papier → 7,47:1
      ΔE le plus court contre **les vingt-sept** couleurs peintes → 26,2
      ΔE le plus court contre les réseaux **en vision deutéranope** → 55,0
  */
  INTERNATIONAL: '#1747b8',
  // Boucles locales open data : bleu-vert, volontairement distinct du jaune
  // PR pour ne pas confondre deux sources différentes sur la carte.
  LOCAL: '#1d7a8c',
  PERSO: '#1e2b23',
  /*
    Réseau non déclaré (issue #284) : une prune sourde, choisie pour ne
    ressembler à aucun balisage réel — aucune fédération française ne balise
    dans ce registre.

    C'est un seuil de **présentation** — il ne change rien à ce qui est
    calculé — donc il se tranche au jugement, à condition d'écrire les pistes
    envisagées et écartées (CLAUDE.md §2) :

    - garder le jaune du PR : c'était le défaut lui-même, en plus discret ;
    - un jaune désaturé : trop proche du PR sur un écran de téléphone au
      soleil, et la distinction ne survivrait pas au premier reflet ;
    - **un gris neutre** — l'idée évidente, et la seule qui ait été écartée
      par la mesure plutôt que par le raisonnement. `#5f5a50` était écrit,
      puis `tests/unit/terrainCouleurs.test.ts` l'a refusé : ΔE 12,8 du
      « dur » et 16,5 de l'« autre » des bandes de terrain, pour un seuil de
      20. Les gris de la carte étaient déjà pris ; l'incertitude ne pouvait
      pas être grise sans se confondre avec un revêtement ;
    - le même jaune en trait pointillé, l'incertitude dite par la forme
      plutôt que par la couleur. C'est la meilleure réponse, et elle reste à
      faire : elle demande un motif de tiret par réseau dans MapLibre, et la
      légende aurait de toute façon besoin d'une couleur.

    La valeur est mesurée, pas choisie à l'œil :

      blanc sur #882a5a → 8,31:1   (WCAG 1.4.3 AA en demande 4,5)
      #882a5a sur le papier → 7,78:1
      ΔE le plus court contre **les vingt et une** couleurs déjà prises
      (réseaux, terrain, POI, base) → 30,6, pour un seuil de 20
  */
  INCONNU: '#882a5a',
}

/**
 * Les réseaux rendus en trait discontinu plutôt qu'en trait plein, sur la
 * carte comme dans la légende.
 *
 * GRP porte déjà ce tireté sur la carte (`trails-base-grp`/`trails-done-grp`,
 * `[4,2]`, `style.ts`) — la distinction par la **forme** que #360 demande
 * pour une paire GR/GRP qui s'effondre en vision deutéranope (ΔE 6,9,
 * `tests/unit/couleursDeReseau.test.ts`). La légende ne le reprenait pas :
 * sa pastille restait pleine, la même règle que « autre » pour le terrain
 * (`TERRAIN_TIRETS`), oubliée au troisième endroit où elle s'applique
 * (§4ter) — le témoin de la légende doit ressembler à ce qui est peint sur
 * la carte, pas seulement sa teinte.
 */
export const NETWORK_TIRETS: Network[] = ['GRP']

/**
 * Le nom de la propriété CSS qui porte la couleur de chaque réseau.
 *
 * `NETWORK_COLORS` donne la valeur ; ceci donne le **jeton**, c'est-à-dire ce
 * qu'une feuille de style écrit. Les deux ne peuvent pas être fusionnés :
 * MapLibre veut un hexadécimal, une feuille veut un `var(--…)`, et aucun des
 * deux ne sait lire l'autre.
 *
 * Cette table vivait dans `tests/unit/couleurs.test.ts`, pour lui seul. Elle
 * remonte ici parce qu'un deuxième test en a eu besoin — celui qui vérifie
 * que chaque balise porte la bonne couleur — et que deux
 * copies de la même correspondance auraient eu le même trou (§4ter).
 */
export const NETWORK_COLOR_VARS: Record<Network, string> = {
  GR: '--rouge-balisage',
  GRP: '--orange-grp',
  PR: '--jaune-pr',
  INTERNATIONAL: '--bleu-international',
  LOCAL: '--bleu-local',
  PERSO: '--vert-noir',
  INCONNU: '--prune-inconnu',
}

export const NETWORK_LABELS: Record<Network, string> = {
  GR: 'GR',
  GRP: 'GR de Pays',
  PR: 'PR',
  INTERNATIONAL: 'Itinéraire international',
  LOCAL: 'Boucle locale',
  PERSO: 'Itinéraire perso',
  INCONNU: 'Réseau non déclaré',
}

/**
 * Le nom accessible d'une commande qui ne peint que le sigle (#1110).
 *
 * Il commence par ce qui est écrit : qui commande à la voix dit « GRP », et
 * « GR de Pays » seul ne répondait pas (WCAG 2.5.3). Un sigle déjà contenu dans
 * le nom ne se répète pas, et « ? » ne se dit pas (#754).
 */
export function nomParlant(network: Network): string {
  const sigle = NETWORK_BADGES[network]
  const nom = NETWORK_LABELS[network]
  const mots = nom.split(' ')
  return /\p{L}/u.test(sigle) && !mots.includes(sigle) ? `${sigle}, ${nom}` : nom
}

/** Nom court écrit à côté de la balise (les libellés longs cassent la mise en page). */
export const NETWORK_BADGES: Record<Network, string> = {
  GR: 'GR',
  GRP: 'GRP',
  PR: 'PR',
  /*
    Pas de sigle peint sur les arbres pour cette famille — contrairement à
    GR, GRP et PR, qui sont les mots du terrain. Les trois autres écritures
    envisagées : « INTL », un anglicisme ; « iwn », le jargon d'OSM, que
    personne ne lit ; « Europe », qui affirme un continent que le tag ne dit
    pas — `iwn` veut dire international, et un chemin transfrontalier hors
    d'Europe porterait le même.
  */
  INTERNATIONAL: 'INTER',
  LOCAL: 'Boucle',
  PERSO: 'PERSO',
  // « ? » plutôt que « NC » ou « Autre » : le point d'interrogation dit
  // l'incertitude sans jargon et sans occuper la place d'un mot. « Autre »
  // affirmerait qu'il y a un autre balisage, ce qu'on ne sait pas non plus.
  INCONNU: '?',
}

/**
 * Ce que chaque famille veut dire, une fois (issue #145).
 *
 * Les sigles sont les bons — ce sont les mots peints sur les arbres, et les
 * remplacer par « long / moyen / court » couperait l'application du terrain.
 * Mais rien ne les introduisait : quelqu'un qui débute ne sait pas si « PR »
 * le concerne.
 */
export const NETWORK_EXPLANATIONS: Record<Network, string> = {
  GR: 'Grande Randonnée : les grands itinéraires balisés blanc et rouge, souvent sur plusieurs jours.',
  GRP: 'GR de Pays : une boucle régionale balisée jaune et rouge, de quelques jours.',
  PR: 'Promenade et Randonnée : un circuit local balisé jaune, en général de deux à six heures.',
  /*
    Cette phrase ne promet aucun balisage, et c'est délibéré : le balisage
    d'un chemin international change d'un pays à l'autre, et nous ne l'avons
    pas lu. Ce que la fiche montre, quand OpenStreetMap le donne, c'est le
    symbole peint lui-même (#290, #381) — une mesure, pas une famille.
  */
  INTERNATIONAL:
    'Itinéraire international déclaré par OpenStreetMap : un chemin qui traverse plusieurs pays — Compostelle, Via Alpina, sentiers européens. Son balisage change selon le pays ; la fiche montre le symbole peint quand OpenStreetMap le renseigne.',
  LOCAL:
    'Boucle communale publiée en open data par une collectivité (Métropole de Lyon, par exemple).',
  PERSO: 'Itinéraire que vous avez importé ou tracé vous-même.',
  INCONNU:
    'OpenStreetMap ne déclare aucun réseau pour cet itinéraire. Ce peut être un PR balisé que personne n’a qualifié, comme un tracé sans le moindre balisage sur le terrain : à vérifier avant de partir.',
}

/**
 * Bleu de la position de l'utilisateur.
 *
 * Le point sur la carte est peint par MapLibre, qui ne lit pas les
 * propriétés personnalisées CSS ; le bouton « où suis-je », lui, ne peut pas
 * lire une constante JavaScript. La valeur existe donc forcément deux fois,
 * et `tests/unit/couleurs.test.ts` empêche les deux de diverger.
 */
export const POSITION_COLOR = '#1d6fa5'
