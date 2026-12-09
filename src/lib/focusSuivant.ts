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
 * Les deux boutons de la démonstration passent par ici plutôt que de
 * recopier cet ordre (§4).
 */
export function fermerEnRendantLeFocus(
  element: HTMLElement | null,
  fermer: () => unknown,
): void {
  const candidats = element ? focusablesSuivants(element) : []
  const conteneur = element?.parentElement ?? null
  void Promise.resolve(fermer()).finally(() => {
    const actif = document.activeElement
    if (actif && actif !== document.body) return
    const dansLeConteneur = (c: HTMLElement) => conteneur?.contains(c) === true
    const cible =
      candidats.find((c) => dansLeConteneur(c) && atteignable(c)) ??
      [...(conteneur?.querySelectorAll<HTMLElement>(FOCALISABLES) ?? [])].find(atteignable) ??
      candidats.find(atteignable)
    cible?.focus()
  })
}

/**
 * Combien de temps attendre la cible. **Jugement**, pas mesure : une zone
 * lente met une trentaine de secondes à venir d'Overpass ; au-delà d'une
 * minute, rendre le focus surprendrait plus qu'il n'aiderait. Ne change
 * aucun calcul, seulement la durée de l'attente (§2).
 */
const ATTENTE_MAX_MS = 60_000

/** La cible repérée par son `data-testid`, celui que les tests visent aussi. */
export const parTestId = (id: string) => (): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

/** Dans le document, et pas désactivé. */
const activable = (el: Element): el is HTMLElement =>
  el instanceof HTMLElement && el.isConnected && !(el as HTMLButtonElement).disabled

/**
 * Rend le focus à la première des cibles que rendent `cibles`, si le geste
 * qui vient d'avoir lieu l'a perdu (#752, audit du 02/12, A6).
 *
 * La sœur de `fermerEnRendantLeFocus` pour les cas où l'on sait **où**
 * aller : le bouton qui rouvre le guide qu'on vient de fermer, celui qui
 * ferme le guide qu'on vient d'ouvrir, « Tracer sur la carte » quand on
 * quitte le tracé.
 *
 * - On n'agit que si **l'élément de départ** a été perdu : retiré du
 *   document, ou désactivé. Un focus que la personne pose elle-même sur
 *   `BODY` (un clic dans le vide) n'est pas à rendre : la première version
 *   le reprenait au premier changement de style de la carte (relecture
 *   adverse de #752).
 * - Le focus est **perdu** quand il est sur `BODY`, ou sur un élément
 *   désactivé ou retiré.
 * - Une cible peut ne pas exister encore (rendu à venir), être désactivée
 *   (zone qui charge) ou refuser le focus (dans une feuille repliée, au
 *   téléphone, `inert`) : on passe à la suivante, et on attend en observant
 *   le document que l'une d'elles le prenne **vraiment**.
 * - On ne prend rien à qui a bougé : le focus ailleurs que sur le départ,
 *   et pas perdu, arrête tout.
 */
export function rendreLeFocusA(...cibles: (() => HTMLElement | null)[]): void {
  const depart = document.activeElement
  // Un départ déjà sur BODY : le geste a déjà fait perdre le focus.
  let departPerdu = depart === null || depart === document.body || !activable(depart)
  let fini = false
  const essayer = () => {
    if (fini) return
    if (!departPerdu && depart !== null && !activable(depart)) departPerdu = true
    const actif = document.activeElement
    const perdu = actif === null || actif === document.body || !activable(actif)
    if (!perdu && actif !== depart) {
      arreter()
      return
    }
    if (!departPerdu) return
    for (const trouver of cibles) {
      const cible = trouver()
      if (!cible || !activable(cible)) continue
      if (cible === actif) {
        arreter()
        return
      }
      if (!perdu) return
      // Sans défiler : la vue reste sur ce que le geste a montré — un avis
      // ramené dans le champ ne doit pas en ressortir (#657, porte de #752).
      cible.focus({ preventScroll: true })
      if (document.activeElement === cible) {
        arreter()
        return
      }
    }
  }
  const observateur = new MutationObserver(essayer)
  const delai = setTimeout(() => {
    arreter()
  }, ATTENTE_MAX_MS)
  function arreter() {
    fini = true
    observateur.disconnect()
    clearTimeout(delai)
  }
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
 * Rend le focus à l'élément qui l'a en ce moment — le bouton ou le champ
 * qu'on vient d'activer — quand il revient après avoir été désactivé ou
 * retiré. C'est le cas de toutes les commandes du choix de zone, désactivées
 * pendant le chargement : une seule garde, posée en capture sur la section
 * (`ZonePicker.tsx`), plutôt qu'une par bouton (§4, relecture adverse de
 * #752).
 */
export function rendreLeFocusAuDepart(): void {
  const depart = document.activeElement
  if (!(depart instanceof HTMLElement) || depart === document.body) return
  rendreLeFocusA(() => (depart.isConnected ? depart : null))
}
