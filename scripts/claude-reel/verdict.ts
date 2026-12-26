/*
  Le tri des réponses du contrôle réel des appels à Claude (issue #719), à
  part du réseau pour être testé sans lui (`tests/unit/claudeReel.test.ts`).

  Même règle que les sources publiques (`scripts/sources/verdict.ts`, #669) :
  une API surchargée ou injoignable ne dit rien de la forme de la requête —
  l'appel est ignoré ; une API qui **refuse** la requête est rouge, parce
  que c'est ce que verrait chaque personne avec sa clé.
*/

/** HTTP qui disent « pas maintenant » : surcharge, panne, crédit du moment. */
const PASSAGERS = new Set([408, 429, 500, 502, 503, 504, 529])

export type Etat = 'vert' | 'ignore' | 'rouge'

export interface Appel {
  /** Le message d'une requête qui n'a pas atteint l'API : réseau, délai. */
  erreur?: string
  /**
   * Tout autre échec : clé absente, réponse d'une forme que le code ne lit
   * plus (relecture adverse de #719). Ce que l'application rencontrerait
   * aussi : rouge, jamais « injoignable ».
   */
  defaut?: string
  /** Le statut HTTP d'un refus de l'API. */
  statut?: number
  stopReason?: string | null
  /** Les arrêts qui disent que l'appel a abouti, propres à chaque usage. */
  arretsAttendus: readonly string[]
  texte?: string
  /** Le nombre d'appels d'outil rendus (questions sur ses sorties). */
  appelsDOutil?: number
  modele?: string
  cout?: number | null
}

export function verdictDe(a: Appel): { etat: Etat; motif: string } {
  if (a.defaut !== undefined) return { etat: 'rouge', motif: a.defaut }
  if (a.erreur !== undefined) return { etat: 'ignore', motif: `injoignable (${a.erreur})` }
  if (a.statut !== undefined) {
    if (PASSAGERS.has(a.statut)) return { etat: 'ignore', motif: `HTTP ${String(a.statut)}` }
    /*
      400 (paramètre ou bêta inconnus), 404 (modèle retiré), 401 et 403 (la
      clé) : rouge. Les deux derniers ne disent rien de l'application, mais
      un contrôle qui ne peut plus rien prouver doit se voir.
    */
    return { etat: 'rouge', motif: `refusé, HTTP ${String(a.statut)}` }
  }
  /*
    Un refus du modèle sur une demande anodine ne dit rien de la forme de la
    requête, que l'API a acceptée : ignoré, comme une surcharge.
  */
  if (a.stopReason === 'refusal') return { etat: 'ignore', motif: 'le modèle a décliné' }
  const problemes: string[] = []
  if (!a.stopReason || !a.arretsAttendus.includes(a.stopReason)) {
    problemes.push(`arrêt « ${String(a.stopReason)} », attendu ${a.arretsAttendus.join(' ou ')}`)
  }
  // `pause_turn` : le serveur rend la main en cours de tour, souvent sans
  // contenu — la requête a été acceptée (revue de passage du 03/12).
  if (a.stopReason !== 'pause_turn' && !a.texte?.trim() && !a.appelsDOutil) {
    problemes.push('ni texte ni appel d’outil')
  }
  if (!a.modele) problemes.push('aucun modèle nommé')
  /*
    Un modèle sans tarif connu : l'application n'affiche alors pas le coût
    (`coutEnDollars`). Ce n'est pas un échec de l'appel, mais c'est le signe
    que le repli a servi un autre modèle, ou que le tarif a changé de nom :
    à regarder, donc rouge.
  */
  if (a.modele && (a.cout === null || a.cout === undefined)) {
    problemes.push(`aucun tarif connu pour ${a.modele}`)
  }
  return problemes.length > 0
    ? { etat: 'rouge', motif: problemes.join(' ; ') }
    : { etat: 'vert', motif: '' }
}

/** `vert` seulement si chaque appel a abouti : un appel ignoré n'a rien prouvé. */
export function etatGlobal(resultats: readonly { etat: Etat }[]): 'rouge' | 'incomplet' | 'vert' {
  if (resultats.some((r) => r.etat === 'rouge')) return 'rouge'
  if (resultats.some((r) => r.etat === 'ignore')) return 'incomplet'
  return 'vert'
}

/**
 * Le coût d'un passage, tel qu'il s'écrit dans le rapport. Une réponse sans
 * tarif connu n'est pas comptée pour zéro : la somme est alors un minimum
 * (§2). Un appel sans réponse (ni modèle) n'entre pas dans le compte.
 */
export function coutDuPassage(appels: readonly Pick<Appel, 'modele' | 'cout'>[]): string {
  let total = 0
  let inconnu = false
  for (const a of appels) {
    if (a.modele === undefined) continue
    if (a.cout === null || a.cout === undefined) inconnu = true
    else total += a.cout
  }
  const somme = `${total.toFixed(4).replace('.', ',')} $`
  return inconnu ? `au moins ${somme} (un modèle sans tarif connu)` : somme
}

/**
 * Un message d'erreur sans la clé. Le SDK reprend l'en-tête fautif dans le
 * sien quand la clé a été mal collée, et le rapport part dans des issues
 * d'un dépôt public, que GitHub ne masque pas comme un journal de flux.
 */
export function masquerLaCle(message: string, cle: string | undefined): string {
  const morceaux = (cle ?? '').split(/\s+/).filter((m) => m.length > 0)
  const sansElle = morceaux.reduce((texte, m) => texte.replaceAll(m, '***'), message)
  return sansElle.replace(/sk-ant-[A-Za-z0-9_-]+/g, '***')
}
