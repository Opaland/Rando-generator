/*
  Le plafond de la clé du dépôt (issue #724) : combien de passages des flux
  qui la reçoivent ont déjà tourné aujourd'hui. Partie pure, testée sans
  réseau (`tests/unit/plafondCi.test.ts`) ; `plafond-ci.mjs` la nourrit avec
  l'API d'Actions.

  Valeur **tranchée par Cédric le 02/12** : 10 passages par jour, tous flux
  confondus, au coût mesuré de 0,14 $ la relecture (run 46880578244). « Jour »
  : le jour UTC, celui des dates que rend l'API — une fenêtre de calendrier,
  remise à zéro à minuit UTC.
*/
export const PLAFOND_CI = 10

/** Les flux qui reçoivent `ANTHROPIC_API_KEY`, par chemin. */
export const FLUX_A_CLE = [
  '.github/workflows/revue-claude.yml',
  '.github/workflows/claude-reel.yml',
  '.github/workflows/textes-claude.yml',
] as const

export interface Passage {
  id: number
  /** Le numéro de tentative : une relance garde l'identifiant du passage. */
  run_attempt?: number
  head_branch: string | null
  path: string
  created_at: string
  conclusion: string | null
}

/**
 * Les passages d'aujourd'hui qui ont pu appeler Claude : un passage annulé,
 * sauté, ou lancé hors de `main` (chaque job à clé est gardé sur `main`)
 * n'a rien coûté ; celui en cours n'est pas compté. Le chemin est lu sans
 * l'éventuel suffixe `@ref` (relecture adverse de #724).
 */
export function passagesDuJour(
  passages: readonly Passage[],
  jourUtc: string,
  courant: number,
  tentativeCourante = 1,
): number {
  /*
    Chaque tentative compte (revue de passage du 03/12) : « Relancer les
    jobs échoués » rappelle Claude sous le même identifiant de passage. Les
    tentatives précédentes du passage en cours comptent aussi.
  */
  const autres = passages
    .filter(
      (p) =>
        p.id !== courant &&
        p.head_branch === 'main' &&
        (FLUX_A_CLE as readonly string[]).includes(p.path.split('@')[0] ?? '') &&
        p.created_at.startsWith(jourUtc) &&
        p.conclusion !== 'cancelled' &&
        p.conclusion !== 'skipped',
    )
    .reduce((n, p) => n + (p.run_attempt ?? 1), 0)
  return autres + (tentativeCourante - 1)
}

export function depasse(compte: number): boolean {
  return compte >= PLAFOND_CI
}
