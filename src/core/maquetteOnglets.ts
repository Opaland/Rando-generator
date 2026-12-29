/**
 * La navigation par onglets (issue #171).
 *
 * Elle a d'abord vécu derrière un drapeau, parce que #177 interdisait de
 * l'industrialiser avant la session E2 — la refonte la plus lourde du
 * backlog, fondée sur une hypothèse de conception. C'est la disposition par
 * défaut depuis que Cédric a tranché de ne pas attendre la session.
 *
 * Ce que cela engage est écrit ici plutôt que perdu dans un historique :
 * l'hypothèse n'a pas été validée, elle a été adoptée. Les accordéons
 * restent servis par `?maquette=accordeons`, ce qui laisse E2 conduisible
 * et laisse un retour en arrière possible sans réécriture.
 */

export type Onglet = 'carte' | 'sorties' | 'progression' | 'reglages'

/**
 * Les sections telles qu'`App.tsx` les empile aujourd'hui. Le prototype les
 * **ré-adresse**, il ne les réécrit pas : c'est ce qui rend le lot tenable,
 * et ce qui garantit qu'E2 juge la navigation, pas une réimplémentation.
 */
export type SectionApp =
  | 'zone'
  | 'enregistrement'
  | 'traces'
  | 'itinerairesPerso'
  | 'tableauDeBord'
  | 'objectifs'
  | 'trouverUneSortie'
  | 'historique'
  | 'listeItineraires'
  | 'reglages'
  | 'claude'
  | 'sauvegarde'

interface DefinitionOnglet {
  cle: Onglet
  libelle: string
}

/*
 * Un champ `intention` a existé ici, portant la question à laquelle chaque
 * onglet répond — « où vais-je, que me reste-t-il ». Rien ne le lisait :
 * une donnée qu'aucun rendu ne consulte finit par mentir, et celle-ci
 * affirmait en plus décider du rangement, ce qu'elle ne faisait pas.
 * Retiré à la revue du sprint 5. Les intentions vivent dans l'issue #171 et
 * dans le commentaire ci-dessus, où elles n'ont rien à prouver.
 */

export const ONGLETS: DefinitionOnglet[] = [
  {
    cle: 'carte',
    libelle: 'Carte',
  },
  {
    cle: 'sorties',
    libelle: 'Sorties',
  },
  {
    cle: 'progression',
    libelle: 'Progression',
  },
  {
    cle: 'reglages',
    libelle: 'Réglages',
  },
]

/**
 * Au-delà de quatre sections, l'onglet redevient le mur qu'on voulait
 * défaire — le risque que l'issue écrit noir sur blanc. Seuil de
 * présentation, tranché au jugement et vérifié par un test plutôt que laissé
 * à la vigilance.
 */
const MAX_SECTIONS_PAR_ONGLET = 4

/**
 * Le rangement suit la table de l'issue partout où elle se prononce. Elle
 * ne se prononce pas sur deux sections — `ZonePicker` et
 * `CustomItineraries` n'y figurent pas — et ces deux-là sont donc placées
 * au jugement, ce qui est exactement le genre de choix qu'une session doit
 * trancher plutôt qu'un développeur seul.
 *
 * - `zone` va sous **Carte** : choisir sa zone, c'est choisir ce que la
 *   carte montre. C'est la seule section que Carte porte, l'onglet reste
 *   donc « plein cadre » au sens de l'issue.
 * - `enregistrement` ouvre **Sorties**, et c'est le seul placement qui se
 *   passe de discussion : l'onglet s'appelle « Sorties » et porte une
 *   chaussure. Enregistrer la sienne y arrive en premier, avant de gérer
 *   celles qui sont déjà là.
 * - `sauvegarde` a quitté **Sorties** pour **Réglages**. Deux raisons, dont
 *   une seule serait faible : exporter et réimporter sa base entière est un
 *   geste d'administration, pas une sortie ; et l'onglet Sorties serait
 *   passé à cinq sections, au-delà du seuil que ce module se donne. Réglages
 *   n'en portait qu'une.
 * - `itinerairesPerso` va sous **Sorties** : importer ses propres tracés
 *   cibles est un geste d'entrée de données, voisin de l'import de traces,
 *   même si l'objet produit est une cible et non une sortie. C'est le
 *   placement dont je suis le moins sûr, et il est posé comme question dans
 *   la fiche de session.
 */
const RANGEMENT: Record<Onglet, SectionApp[]> = {
  carte: ['zone'],
  sorties: ['enregistrement', 'traces', 'itinerairesPerso', 'historique'],
  progression: [
    'tableauDeBord',
    'objectifs',
    'trouverUneSortie',
    'listeItineraires',
  ],
  reglages: ['reglages', 'claude', 'sauvegarde'],
}

export function sectionsDeLOnglet(onglet: Onglet): SectionApp[] {
  return RANGEMENT[onglet]
}

export { MAX_SECTIONS_PAR_ONGLET }

/**
 * Identifiants d'ancrage des sections, pour amener à l'une d'elles.
 *
 * La barre d'onglets existe à toutes les largeurs depuis le 23/08. Sur
 * téléphone elle **filtre** les sections ; sur grand écran, le panneau
 * colonne continue de tout montrer et cliquer un onglet **amène à sa
 * première section**.
 *
 * Filtrer sur grand écran était l'autre lecture, et elle a été essayée : une
 * soixantaine de tests de bout en bout perdaient l'accès aux panneaux — ce
 * qui dit surtout qu'on y cacherait les trois quarts d'un écran qui a la
 * place de tout montrer.
 *
 * Un identifiant, pas un sélecteur : le composant décide comment l'atteindre.
 * Le cœur n'a pas à connaître le DOM.
 */
const ANCRES: Record<SectionApp, string> = {
  zone: 'zone',
  enregistrement: 'enregistrement',
  traces: 'traces',
  itinerairesPerso: 'itineraires-perso',
  tableauDeBord: 'tableau-de-bord',
  objectifs: 'objectifs',
  trouverUneSortie: 'trouver-une-sortie',
  listeItineraires: 'liste-itineraires',
  historique: 'historique',
  reglages: 'reglages',
  claude: 'claude',
  sauvegarde: 'sauvegarde',
}

/**
 * Le repère de « Affichage » (`ModeSwitch`). Il n'est la section d'aucun
 * onglet : il est rendu hors de toute condition, juste avant les sections
 * de « Réglages » (#576), pour rester visible dans les deux modes.
 */
export const ANCRE_AFFICHAGE = 'affichage'

/**
 * Le repère à atteindre quand on choisit cet onglet : sa première section,
 * sauf pour « Réglages », qui s'ouvre sur « Affichage » à toutes les
 * largeurs — au PC, viser la section « reglages » faisait sauter le gros
 * texte hors de l'écran (audit du 02/12, U6, #741).
 */
export function ancreDeLOnglet(onglet: Onglet): string {
  if (onglet === 'reglages') return ANCRE_AFFICHAGE
  const premiere = sectionsDeLOnglet(onglet)[0]
  return premiere ? ANCRES[premiere] : ''
}

/** L'identifiant d'ancrage d'une section, pour le poser sur son conteneur. */
export function ancreDeSection(section: SectionApp): string {
  return ANCRES[section]
}

type Disposition = 'onglets' | 'accordeons'

/**
 * Quelle disposition afficher.
 *
 * Les onglets sont maintenant la disposition par défaut. Ils ont d'abord
 * vécu derrière `?maquette=onglets`, parce que #177 interdisait de les
 * industrialiser avant la session E2 ; c'est Cédric qui a décidé de les
 * passer devant sans attendre la session.
 *
 * L'ancienne disposition reste atteignable par `?maquette=accordeons`, et
 * ce n'est pas une politesse : c'est ce qui permet de conduire E2 malgré
 * tout, en donnant à un groupe l'URL des accordéons et à l'autre l'URL nue.
 * Une bascule qu'on retire ferme la porte à la comparaison en même temps
 * qu'elle simplifie le code.
 *
 * La comparaison est stricte : une valeur voisine rend les onglets, jamais
 * un troisième comportement.
 */
export function dispositionDemandee(recherche: string): Disposition {
  try {
    return new URLSearchParams(recherche).get('maquette') === 'accordeons'
      ? 'accordeons'
      : 'onglets'
  } catch {
    return 'onglets'
  }
}

/**
 * Les trois positions de la feuille glissante sur téléphone.
 *
 * Le type vivait dans `App.tsx`. Il remonte ici parce qu'une règle a besoin
 * de le connaître : celle qui décide où poser la feuille quand on change
 * d'onglet, et qui ne peut pas s'éprouver dans un gestionnaire d'événement.
 */
export type PositionFeuille = 'repliee' | 'moitie' | 'pleine'

/**
 * Où poser la feuille en arrivant sur un onglet (AUDIT_UX.md, constat U3 ;
 * revu le 29/09, audit UI de l'issue #171).
 *
 * Mesuré avant la première correction : feuille repliée à 52 px, on touche
 * « Progression », la feuille reste à 52 px. L'onglet s'allumait, l'écran ne
 * bougeait pas, et il fallait deviner qu'un second geste restait à faire.
 *
 * Deux règles, et rien de plus :
 *
 * - un onglet qui n'a rien à montrer hors de la feuille l'ouvre à mi-hauteur
 *   si elle est fermée ;
 * - changer d'onglet ne rétrécit jamais — **sauf pour « Carte »**, le seul
 *   dont le contenu utile est *derrière* la feuille et non dedans.
 *
 * Cette exception a d'abord été écartée : replier en arrivant sur « Carte »
 * ferait perdre sa place dans la liste des zones après un aller-retour, coût
 * jugé pire que le bénéfice. Mesuré en vrai depuis (Pixel 7, #171) : en
 * dépliant « Sorties » en pleine hauteur puis en retapant « Carte », la carte
 * restait à 7 % de l'écran (56 px sur 855), cachée par le panneau de l'onglet
 * précédent — pas un aller-retour sur elle-même, mais n'importe quel autre
 * onglet laissé grand ouvert qui la rendait invisible. Le coût réel dépassait
 * largement celui qu'on avait pesé : « Carte » replie donc systématiquement…
 *
 * **… sauf que non.** Ce repli systématique a cassé la CI le lendemain (15
 * tests e2e rouges, run GitHub 36541166319) : `sectionsDeLOnglet('carte')`
 * vaut `['zone']`, le sélecteur de zone vit *dans* la feuille, pas sur la
 * carte. Le replier avant tout choix de zone rend `zone-pilat` et les autres
 * boutons de zone intouchables — recouverts par la poignée elle-même,
 * mesuré en CI : « intercepts pointer events », 30 s de tentatives, échec.
 * Le contenu utile de « Carte » n'est *derrière* la feuille qu'une fois une
 * zone chargée ; avant ça, il est *dedans*, exactement comme les trois
 * autres onglets. L'exception ne s'applique donc que si `zoneChargee`.
 */
export function positionPourOnglet(
  onglet: Onglet,
  courante: PositionFeuille,
  zoneChargee: boolean,
): PositionFeuille {
  if (onglet === 'carte' && zoneChargee) return 'repliee'
  return courante === 'repliee' ? 'moitie' : courante
}

/**
 * Où poser la feuille tant que personne ne l'a touchée (AUDIT_UX.md, U1).
 *
 * Deux raisons de la laisser basse, et une seule de l'ouvrir :
 *
 * - le guide de premier lancement est affiché : il lui faut la hauteur.
 *   Mesuré avant correction sur 390 × 844, son bouton « Voir un exemple »
 *   tombait 46 px sous le bord de la feuille, recouvert et non cliquable —
 *   alors que c'est le seul chemin qui montre le produit à quelqu'un qui
 *   n'a encore aucune trace ;
 * - une zone a été restaurée du cache : on revient regarder sa carte.
 *
 * Sinon la feuille s'ouvre à mi-hauteur : il n'y a rien à voir sur la carte
 * et tout à faire dans le panneau.
 *
 * Rien à désactiver quand le guide se ferme : `guideAffiche` redevient faux,
 * la position se recalcule, la feuille remonte. Un effet qui l'aurait
 * repositionnée aurait fait la même chose en moins fiable.
 */
export function positionInitiale({
  guideAffiche,
  zoneRestauree,
}: {
  guideAffiche: boolean
  zoneRestauree: boolean
}): PositionFeuille {
  return guideAffiche || zoneRestauree ? 'repliee' : 'moitie'
}

/**
 * La position réellement peinte, une fois la hauteur de l'écran connue (#1109).
 *
 * Mesuré à 320 × 256 — un écran de 1 280 × 1 024 zoomé à 400 %, la taille que
 * vise WCAG 1.4.10 : à mi-hauteur, la poignée et les onglets prenaient tout et
 * laissaient **11 px** de contenu. Sur un écran bas, il n'y a donc pas de
 * mi-hauteur : la feuille est repliée ou pleine.
 *
 * Tous les chemins passent ici — onglet, poignée, démarrage, sortie reprise —
 * plutôt que chacun posant sa position (CLAUDE.md §4). Et le choix d'origine
 * reste en mémoire : dézoomer rend la mi-hauteur.
 */
export function positionPeinte(
  position: PositionFeuille,
  ecranBas: boolean,
): PositionFeuille {
  return ecranBas && position === 'moitie' ? 'pleine' : position
}

/**
 * Ce qui est replié n'est pas atteignable au clavier.
 *
 * Mesuré le 24/08 sur 390 × 844, feuille repliée à 52 px : la tabulation
 * traversait **vingt-six** éléments qu'aucun pixel ne montrait — les quinze
 * boutons de zone, les six itinéraires en vedette, deux champs de saisie,
 * deux en-têtes d'accordéon et le lien de pied de page. On appuie sur Entrée
 * sans savoir sur quoi, et l'un de ces boutons charge un département entier.
 *
 * `overflow: hidden` cache sans retirer : c'est exactement le mode d'échec du
 * §1bis, vu depuis le clavier plutôt que depuis un test — un élément écrêté
 * garde un rectangle valide, et le parcours de tabulation ne regarde même pas
 * cela.
 *
 * La règle vit ici parce qu'elle décide de deux choses à la fois — ce qui est
 * peint, et ce qui est atteignable — et qu'une condition consultée à deux
 * titres se nomme (§4).
 *
 * Sur grand écran, la feuille n'existe pas : la position y garde sa dernière
 * valeur, si bien qu'on peut arriver en large avec `repliee` en mémoire sans
 * que rien ne soit replié. Le panneau replié de grand écran, lui, porte
 * `hidden`, qui retire déjà du parcours.
 */
export function contenuHorsDAtteinte(
  position: PositionFeuille,
  compact: boolean,
): boolean {
  return compact && position === 'repliee'
}
