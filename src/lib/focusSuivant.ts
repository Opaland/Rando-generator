import { PIRE_ATTENTE_OVERPASS_MS } from '../core/overpass.ts'

/**
 * L'élément que le clavier atteindrait juste après `element`, hors de lui —
 * ou `null`.
 *
 * Un bouton qui disparaît avec ce qu'il ferme laissait le focus sur `BODY` :
 * au clavier, on repartait du haut de la page (#658, WCAG 2.4.3). Il se
 * repère **avant** la disparition, puisqu'après, `element` n'est plus dans le
 * document.
 *
 * Pourquoi la suite et non l'élément qui avait déclenché l'avis : celui de la
 * démonstration est un geste quelconque (choisir une zone, importer), qu'on
 * ne connaît pas, et la suite du document est celle de la lecture. Écartée
 * aussi : un conteneur en `tabindex="-1"`, qui rend le focus sans rendre de
 * cible utilisable (§2, choix de présentation).
 */
const FOCALISABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Atteignable au clavier, et affiché. `checkVisibility` manque à jsdom et à
 * Safari avant la 17.4 (2024) ; sans lui, l'élément est pris tel quel. Il ne
 * voit pas non plus un ancêtre en `overflow: hidden` ou `inert` (§1bis) :
 * ce qui suit un avis qu'on vient de cliquer est dans une feuille ouverte.
 */
function atteignable(candidat: HTMLElement): boolean {
  if (!candidat.isConnected || candidat.matches('[tabindex="-1"]')) return false
  const visible = (candidat as { checkVisibility?: () => boolean }).checkVisibility
  return !visible || visible.call(candidat)
}

/** Tout ce que le clavier atteindrait après `element`, hors de lui, dans l'ordre. */
function focusablesSuivants(element: HTMLElement): HTMLElement[] {
  return [...element.ownerDocument.querySelectorAll<HTMLElement>(FOCALISABLES)].filter(
    (c) =>
      !element.contains(c) &&
      atteignable(c) &&
      (element.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  )
}

export function focusableSuivant(element: HTMLElement): HTMLElement | null {
  return focusablesSuivants(element)[0] ?? null
}

/**
 * Ferme ce que porte `element`, et rend le focus à ce qui le suit.
 *
 * Les candidats se repèrent avant `fermer`, puisqu'après, `element` a quitté
 * le document. Le focus va au premier qui y est encore quand `fermer` a
 * fini, promesse comprise : « Quitter la démonstration » démonte le tableau
 * de bord qui suivait l'avis dans l'onglet « Progression », et un `focus()`
 * sur un nœud détaché laissait BODY (relecture adverse du 03/11). Dans
 * l'ordre : un suivant encore là dans le conteneur de l'avis, sinon ce que
 * ce conteneur contient maintenant, et seulement ensuite ce qui suit
 * ailleurs — le focus reste où l'on lisait.
 *
 * Et seulement si le focus est encore perdu : « Quitter » attend la
 * relecture de la base, et qui a bougé entre-temps garde sa place.
 *
 * `priorite` passe avant : au téléphone, quitter l'exemple ramène le guide
 * et replie la feuille, dont tout ce qui suivait l'avis devient `inert` —
 * le focus donné là repartait aussitôt sur `BODY` (#887).
 *
 * Les deux boutons de la démonstration passent par ici plutôt que de
 * recopier cet ordre (§4).
 */
export function fermerEnRendantLeFocus(
  element: HTMLElement | null,
  fermer: () => unknown,
  priorite?: () => HTMLElement | null,
): void {
  const candidats = element ? focusablesSuivants(element) : []
  const conteneur = element?.parentElement ?? null
  void Promise.resolve(fermer()).finally(() => {
    const actif = document.activeElement
    if (actif && actif !== document.body) return
    const dansLeConteneur = (c: HTMLElement) => conteneur?.contains(c) === true
    const cible =
      priorite?.() ??
      candidats.find((c) => dansLeConteneur(c) && atteignable(c)) ??
      [...(conteneur?.querySelectorAll<HTMLElement>(FOCALISABLES) ?? [])].find(atteignable) ??
      candidats.find(atteignable)
    cible?.focus()
  })
}

/**
 * Combien de temps attendre au plus : le pire chargement d'Overpass — son
 * délai épuisé sur chacun des miroirs —, plus une minute pour lire la
 * réponse et peindre la zone. La minute est un **jugement**, pas une
 * mesure ; elle ne change aucun calcul (§2).
 *
 * Dérivé plutôt qu'écrit : la valeur en dur, 300 s, avait été posée en
 * croyant couvrir ce pire cas, qui fait 360 s (revue globale du 12/12,
 * #841). La première version s'arrêtait même à 60 s (revue du 09/12).
 */
export const ATTENTE_MAX_MS = PIRE_ATTENTE_OVERPASS_MS + 60_000

/** La cible repérée par un sélecteur. */
export const parSelecteur = (selecteur: string) => (): HTMLElement | null =>
  document.querySelector<HTMLElement>(selecteur)

/** La cible repérée par son `data-testid`, celui que les tests visent aussi. */
export const parTestId = (id: string) => parSelecteur(`[data-testid="${id}"]`)

/**
 * Dans une partie que l'application vient de fermer : la feuille repliée
 * (`inert`), le panneau replié au bureau (`hidden`). Le bouton y est encore,
 * activable, mais le navigateur lui retire le focus au rendu suivant : sans
 * cette question, on prenait ce retrait pour un geste de la personne.
 */
const horsDAtteinte = (el: Element): boolean => el.closest('[inert], [hidden]') !== null

/**
 * Le focus est-il tenu par cet élément ? Dans le document, pas `BODY`, pas
 * désactivé — un SVG compris : le profil altimétrique se parcourt au
 * clavier, et le prendre pour un focus perdu le volait (revue du 09/12).
 */
const tientLeFocus = (el: Element | null): boolean =>
  el !== null &&
  el !== document.body &&
  el.isConnected &&
  !el.matches(':disabled') &&
  !horsDAtteinte(el)

/** Une cible à qui donner le focus. */
const activable = (el: HTMLElement): boolean =>
  el.isConnected && !el.matches(':disabled') && !horsDAtteinte(el)

/**
 * Un seul geste observé à la fois, le dernier : ▶ surveillait encore « Pause »
 * quand on l'activait, et rendait le focus à sa propre cible de repli, la
 * poignée, au lieu de « Reprendre ».
 */
let arreterLeGestePrecedent: () => void = () => undefined

/**
 * Rend le focus à la première des cibles que rendent `cibles`, si le geste
 * qui vient d'avoir lieu l'a perdu (#752, audit du 02/12, A6).
 *
 * La sœur de `fermerEnRendantLeFocus` pour les cas où l'on sait **où**
 * aller. Les règles, dans l'ordre où elles sont tenues :
 *
 * - le focus ailleurs que sur le départ, et tenu (un bouton, un champ, le
 *   profil SVG) : la personne a bougé, on renonce ;
 * - le départ retiré ou désactivé : le focus est perdu **par le geste**, on
 *   le rend ;
 * - le focus perdu alors que le départ est encore là et activable : c'est la
 *   personne qui l'a posé sur `BODY` (un clic dans le vide), on renonce —
 *   la première version le reprenait plus tard (relectures de #752) ;
 * - sinon le focus est encore sur le départ : on attend le rendu.
 *
 * Une cible peut ne pas exister encore, être désactivée ou refuser le focus
 * (feuille repliée, `inert`) : on passe à la suivante, et on observe le
 * document jusqu'à ce que l'une le prenne **vraiment**, sans défiler. La
 * cible qui l'a pris devient le départ : si le même geste la désactive à son
 * tour, le focus lui revient encore.
 */
export function rendreLeFocusA(...cibles: (() => HTMLElement | null)[]): void {
  arreterLeGestePrecedent()
  let depart = document.activeElement
  // Retenu une fois constaté : un départ retiré puis remis (une zone
  // rechargée) reste un départ perdu par le geste.
  let departPerdu = false
  let fini = false
  const essayer = () => {
    if (fini) return
    const actif = document.activeElement
    if (actif !== depart && tientLeFocus(actif)) {
      arreter()
      return
    }
    if (!departPerdu) {
      if (tientLeFocus(depart)) {
        // Focus encore sur le départ : attendre. Sur BODY de la main de la
        // personne, départ intact : renoncer, pour de bon.
        if (actif !== depart) arreter()
        return
      }
      departPerdu = true
    }
    for (const trouver of cibles) {
      const cible = trouver()
      if (!cible || !activable(cible)) continue
      // Sans défiler : la vue reste sur ce que le geste a montré — un avis
      // ramené dans le champ ne doit pas en ressortir (#657, porte de #752).
      cible.focus({ preventScroll: true })
      if (document.activeElement === cible) {
        // La cible devient le départ, et l'on continue d'observer : choisir
        // une suggestion retire la liste **puis** désactive le champ du lieu
        // pendant le chargement — s'arrêter ici rendait le focus à un champ
        // qui le reperdait aussitôt (revue du 09/12). Les mêmes règles
        // arrêtent ensuite l'observation : la personne bouge, ou le délai.
        depart = cible
        departPerdu = false
        return
      }
    }
  }
  const observateur = new MutationObserver(essayer)
  const delai = setTimeout(() => {
    arreter()
  }, ATTENTE_MAX_MS)
  function arreter() {
    // Une garde finie reste « la précédente » du geste suivant.
    if (fini) return
    fini = true
    observateur.disconnect()
    clearTimeout(delai)
  }
  arreterLeGestePrecedent = arreter
  observateur.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden', 'inert', 'class', 'style', 'data-position'],
  })
  // Le geste a souvent déjà fait perdre le focus ; sinon le rendu à venir
  // le fera, et l'observateur le verra.
  queueMicrotask(essayer)
}

/**
 * Rend le focus à la commande qu'on vient d'activer quand le geste l'a
 * retirée ou désactivée : elle-même si elle revient (zone réactivée après
 * le chargement), sinon celle qui porte son `data-testid` (« Actualiser »,
 * remonté comme un nœud neuf), sinon les `replis` dans l'ordre (une
 * suggestion de ville, qui ne revient pas).
 *
 * Posée en capture sur un conteneur — le choix de zone, le panneau de tracé
 * — elle garde toutes ses commandes d'un coup (§4) : la première version
 * n'en gardait qu'une par appel, et en oubliait (revue du 09/12).
 */
export function rendreLeFocusAuDepart(...replis: (() => HTMLElement | null)[]): void {
  const depart = document.activeElement
  if (!(depart instanceof HTMLElement) || depart === document.body) return
  const id = depart.dataset['testid']
  rendreLeFocusA(
    () => (depart.isConnected ? depart : null),
    ...(id ? [parTestId(id)] : []),
    ...replis,
  )
}

/**
 * La garde du choix de zone (`ZonePicker.tsx`, en capture) : la commande
 * activée, sinon — une suggestion de ville, qui ne revient pas — la zone
 * choisie, puis le champ du lieu (#752, revue du 09/12).
 */
export function garderLeFocusDuChoixDeZone(): void {
  rendreLeFocusAuDepart(
    parSelecteur('[data-testid="zone-liste"] [aria-pressed="true"]'),
    parTestId('lieu-input'),
  )
}

/**
 * Après une suppression confirmée, le focus va à ce qui suivait la ligne
 * partie, et à défaut à ce qui la précédait : la liste continue là où on la
 * lisait. Repéré avant, puisqu'après, la ligne n'est plus dans le document.
 */
export function rendreLeFocusAuVoisin(element: HTMLElement): void {
  const precedents = [
    ...element.ownerDocument.querySelectorAll<HTMLElement>(FOCALISABLES),
  ].filter(
    (c) =>
      atteignable(c) &&
      (element.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
  )
  rendreLeFocusA(
    ...[...focusablesSuivants(element), ...precedents.reverse()].map(
      (c) => () => (c.isConnected ? c : null),
    ),
  )
}

/** L'enregistreur : chaque geste remplace le bouton activé par le suivant. */
export function garderLeFocusDeLaSortie(): void {
  rendreLeFocusAuDepart(
    parTestId('sortie-pause'),
    parTestId('sortie-reprendre'),
    parTestId('sortie-demarrer'),
  )
}

/** « Je l'ai déjà fait » : chaque étape remplace la précédente. */
export function garderLeFocusDeLaDeclaration(): void {
  rendreLeFocusAuDepart(
    parTestId('declare-date'),
    parTestId('declare-retirer'),
    parTestId('declare-ouvrir'),
  )
}
