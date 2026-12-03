/**
 * Le plafond des demandes à Claude dans l'application (issue #724).
 *
 * Sentiers n'a pas de serveur : il n'y a personne d'autre à bloquer que nos
 * propres appels, et ils partent avec la clé — donc l'argent — de la
 * personne. Le plafond la protège d'un double clic, d'une boucle ou d'un
 * onglet oublié, compté dans son navigateur.
 *
 * Valeurs **tranchées par Cédric le 02/12** : 10 demandes par heure, 30 par
 * jour. Une « demande » est un geste de la personne — un bilan, un récit,
 * une question — et non chaque requête à l'API : une question peut en faire
 * plusieurs (les outils), et c'est le geste qu'elle voit et qu'elle compte.
 * Fenêtres glissantes : les 60 dernières minutes, les 24 dernières heures.
 */
export const PLAFOND_HEURE = 10
export const PLAFOND_JOUR = 30

const HEURE = 60 * 60 * 1000
const JOUR = 24 * HEURE

export type Decision =
  | { autorise: true }
  | { autorise: false; raison: 'heure' | 'jour'; possibleA: number }

/** Le premier plafond qui refuse à `t`, sans chercher plus loin. */
function refus(passees: readonly number[], t: number): Extract<Decision, { autorise: false }> | null {
  const recentes = passees.filter((p) => Number.isFinite(p) && t - p < JOUR).sort((a, b) => a - b)
  if (recentes.length >= PLAFOND_JOUR) {
    // La plus ancienne des 30 dernières sort de la fenêtre en premier.
    const libere = recentes[recentes.length - PLAFOND_JOUR] as number
    return { autorise: false, raison: 'jour', possibleA: libere + JOUR }
  }
  const derniereHeure = recentes.filter((p) => t - p < HEURE)
  if (derniereHeure.length >= PLAFOND_HEURE) {
    const libere = derniereHeure[derniereHeure.length - PLAFOND_HEURE] as number
    return { autorise: false, raison: 'heure', possibleA: libere + HEURE }
  }
  return null
}

/**
 * Peut-on faire une demande à `maintenant`, sachant les instants (ms) des
 * demandes passées ? Un instant futur (horloge reculée) compte comme
 * récent : on ne relâche pas un plafond sur une horloge douteuse.
 *
 * L'échéance annoncée est celle où **les deux** plafonds laissent passer :
 * le jour peut se libérer pendant que l'heure refuse encore (relecture
 * adverse de #724). Chaque tour avance strictement, et les instants sont en
 * nombre fini : la boucle s'arrête ; la borne n'est qu'un garde-fou.
 */
export function decider(passees: readonly number[], maintenant: number): Decision {
  const premier = refus(passees, maintenant)
  if (premier === null) return { autorise: true }
  let r = premier
  for (let tour = 0; tour < 1000; tour++) {
    const suivant = refus(passees, r.possibleA)
    if (suivant === null) break
    r = { ...premier, possibleA: suivant.possibleA }
  }
  return r
}

/**
 * L'échéance, dite pour être lue : l'heure seule le jour même, « demain »
 * le lendemain, la date au-delà — le plafond du jour peut lever le blocage
 * le lendemain, et « 09:15 » seul se lirait « ce matin » (relecture adverse
 * de #724). Heure locale de l'appareil.
 */
export function echeance(t: number, maintenant: number): string {
  const d = new Date(t)
  const deux = (n: number) => String(n).padStart(2, '0')
  const heure = `${deux(d.getHours())}:${deux(d.getMinutes())}`
  const jour = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const ecart = Math.round((jour(d) - jour(new Date(maintenant))) / JOUR)
  if (ecart <= 0) return heure
  if (ecart === 1) return `demain à ${heure}`
  return `le ${deux(d.getDate())}/${deux(d.getMonth() + 1)} à ${heure}`
}

/** Ce qu'on garde du journal : les 24 dernières heures, rien de plus. */
export function elaguer(passees: readonly number[], maintenant: number): number[] {
  return passees.filter((t) => Number.isFinite(t) && maintenant - t < JOUR)
}

/** Le message dit pourquoi, et jusqu'à quand. */
export function messageDePlafond(d: Extract<Decision, { autorise: false }>, heure: (t: number) => string): string {
  const combien = d.raison === 'heure' ? `${String(PLAFOND_HEURE)} demandes en une heure` : `${String(PLAFOND_JOUR)} demandes en 24 heures`
  return `Plafond atteint : ${combien}, pour protéger votre crédit Anthropic. Rien n’a été envoyé. Prochaine demande possible ${/^\d/.test(heure(d.possibleA)) ? 'à ' : ''}${heure(d.possibleA)}.`
}
