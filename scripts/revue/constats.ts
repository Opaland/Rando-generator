/*
  La relecture adverse en CI (#714) : la partie pure, testée sans réseau
  (`tests/unit/revueClaude.test.ts`).

  Le modèle lit le diff d'une PR — du texte que n'importe quel auteur de PR
  écrit, donc une donnée, jamais une consigne. Ce qu'il rend n'est pas cru :
  `validerConstats` tourne dans un job qui n'a ni le modèle ni la clé, et ne
  garde que ce qui a la forme d'un constat sur un fichier du diff ;
  `commentaire` neutralise ce qui pourrait agir une fois posté sur GitHub.
*/

export const GRAVITES = ['bloquant', 'important', 'mineur'] as const
export type Gravite = (typeof GRAVITES)[number]

export interface Constat {
  fichier: string
  ligne: number
  gravite: Gravite
  constat: string
  scenario: string
}

/*
  Bornes de présentation, tranchées au jugement (CLAUDE.md §2) : elles ne
  changent pas ce que le modèle trouve, seulement ce qui est posté. Quinze
  constats tiennent dans un commentaire qu'on lit en entier. Un texte plus
  long que la borne est écarté, pas coupé : une phrase coupée dirait autre
  chose que ce qui a été écrit.

  3 000 caractères, et non plus 800 (#718) : au premier passage réel, le seul
  constat rendu — devenu #717 — faisait 1 410 caractères et son scénario
  1 516 ; 800 jetait justement le plus précis. 3 000 laisse le double de ce
  cas mesuré, au jugement. Écartées : 2 000 (une marge de 30 % sur un seul
  cas observé), et aucune borne (un texte du modèle sans limite finit tel
  quel sur GitHub). Le modèle connaît la borne : `consigneDeLongueur`.

  On lui demande 2 500, et la validation tolère 3 000 (relecture adverse de
  #718) : un modèle compte mal ses caractères, et un texte visé juste sous la
  borne ne doit pas être jeté pour quelques caractères. Marge au jugement.
*/
export const CONSTATS_MAX = 15
export const TEXTE_MAX = 3000
export const LONGUEUR_DEMANDEE = 2500

/*
  La limite d'un commentaire GitHub est 65 536 caractères (limite de GitHub,
  empruntée, pas inventée). Quinze constats de deux fois 3 000 caractères la
  dépassent, et `inerte` peut quintupler un texte (`&` → `&amp;`) : au-delà,
  l'API refuse le commentaire et rien n'est posté (relecture adverse de
  #718). Le budget laisse 5 536 caractères à l'en-tête, à la ligne des
  rejets et au pied — marge au jugement, ces trois-là en font moins de 1 000.
*/
const CORPS_MAX = 60_000

/** La phrase de la consigne qui donne la borne au modèle (`relire.mjs`). */
export function consigneDeLongueur(): string {
  return `Le texte de chaque \`constat\` et celui de chaque \`scenario\` tiennent chacun en ${String(LONGUEUR_DEMANDEE)} caractères au plus : un texte plus long risque d'être écarté sans être lu.`
}

/** Le schéma imposé au modèle (`output_config.format`), le même que la validation. */
export const SCHEMA_CONSTATS = {
  type: 'object',
  properties: {
    constats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          fichier: { type: 'string' },
          ligne: { type: 'integer' },
          gravite: { type: 'string', enum: [...GRAVITES] },
          constat: { type: 'string' },
          scenario: { type: 'string' },
        },
        required: ['fichier', 'ligne', 'gravite', 'constat', 'scenario'],
        additionalProperties: false,
      },
    },
  },
  required: ['constats'],
  additionalProperties: false,
} as const

const texteNonVide = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/** Pourquoi un constat est écarté : dit dans le commentaire (#718). */
export type RaisonDeRejet = 'hors_du_diff' | 'nom_douteux' | 'forme' | 'trop_long' | 'au_dela' | 'place'
export type Rejets = Partial<Record<RaisonDeRejet, number>>

/*
  Le nom du fichier vient de l'auteur de la PR, et il est cité dans un bloc
  de code : un backtick le fermerait, et `@` ou un lien redeviendraient
  actifs (relecture adverse de #714, mesuré). Plutôt que de l'échapper à
  moitié, un nom qui porte l'un de ces caractères est écarté — aucun fichier
  de ce dépôt n'en a.
*/
const NOM_DOUTEUX = /[`@<>[\]\r\n]/

/** La raison d'écarter ce constat, ou `null` s'il est gardé. */
function raisonDeRejet(brut: unknown, fichiers: ReadonlySet<string>): RaisonDeRejet | null {
  if (typeof brut !== 'object' || brut === null) return 'forme'
  const c = brut as Record<string, unknown>
  if (
    typeof c['fichier'] !== 'string' ||
    !Number.isSafeInteger(c['ligne']) ||
    (c['ligne'] as number) < 1 ||
    !GRAVITES.includes(c['gravite'] as Gravite) ||
    !texteNonVide(c['constat']) ||
    !texteNonVide(c['scenario'])
  ) {
    return 'forme'
  }
  if (NOM_DOUTEUX.test(c['fichier'])) return 'nom_douteux'
  if (!fichiers.has(c['fichier'])) return 'hors_du_diff'
  if (c['constat'].length > TEXTE_MAX || c['scenario'].length > TEXTE_MAX) return 'trop_long'
  return null
}

export function validerConstats(
  brut: unknown,
  fichiersDuDiff: readonly string[],
): { constats: Constat[]; rejets: Rejets; illisible?: true } {
  const liste = (brut as { constats?: unknown } | null)?.constats
  if (!Array.isArray(liste)) return { constats: [], rejets: {}, illisible: true }
  const fichiers = new Set(fichiersDuDiff)
  const rejets: Rejets = {}
  const ecarter = (raison: RaisonDeRejet) => {
    rejets[raison] = (rejets[raison] ?? 0) + 1
  }
  const constats: Constat[] = []
  for (const c of liste) {
    const raison = raisonDeRejet(c, fichiers)
    if (raison !== null) ecarter(raison)
    else if (constats.length >= CONSTATS_MAX) ecarter('au_dela')
    else {
      const { fichier, ligne, gravite, constat, scenario } = c as Constat
      constats.push({ fichier, ligne, gravite, constat, scenario })
    }
  }
  return { constats, rejets }
}

/** Chaque raison, dite au commentaire, dans un ordre fixe. */
const RAISONS: readonly [RaisonDeRejet, string][] = [
  ['hors_du_diff', 'sur un fichier hors du diff'],
  ['nom_douteux', 'au nom de fichier douteux'],
  ['forme', 'de forme invalide'],
  ['trop_long', `plus long que ${String(TEXTE_MAX)} caractères`],
  ['au_dela', `au-delà des ${String(CONSTATS_MAX)} premiers`],
  ['place', 'faute de place dans le commentaire'],
]

/**
 * Un texte du modèle, rendu inerte pour GitHub : aucune mention (`@` suivi
 * d'une espace sans chasse), aucun HTML ni entité HTML, aucun bloc de code, aucun lien
 * Markdown, et aucune adresse nue que GitHub transformerait en lien
 * (`://` et `www.` coupés par la même espace sans chasse).
 */
function inerte(texte: string): string {
  return texte
    // D'abord : sans lui, `&#64;` se lirait `@` une fois affiché.
    .replaceAll('&', '&amp;')
    .replaceAll('@', '@\u200b')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('`', 'ʼ')
    .replaceAll('](', '] (')
    .replaceAll('://', ':\u200b//')
    .replaceAll(/www\./gi, (w) => `${w.slice(0, 3)}\u200b.`)
    .replaceAll(/[\r\n]+/g, ' ')
}

const PIED = '\n---\n_Generated by [Claude Code](https://claude.ai/code)_\n'

export function commentaire(
  constats: readonly Constat[],
  rejets: Rejets,
  meta: { modele: string; coutDollars: number | null; pr: number },
): string {
  const cout =
    meta.coutDollars === null
      ? 'coût non connu'
      : `${meta.coutDollars.toFixed(2).replace('.', ',')} $`
  const lignes = [
    `## Relecture adverse par Claude (#714)`,
    '',
    `PR #${String(meta.pr)}, modèle \`${inerte(meta.modele)}\`, ${cout}. Le modèle n'a lu que le diff, sans pouvoir vérifier dans le dépôt : chaque constat est à vérifier avant d'agir.`,
    '',
  ]
  if (constats.length === 0) lignes.push('Aucun constat.')
  let place = CORPS_MAX - lignes.join('\n').length
  let sansPlace = 0
  for (const c of constats) {
    const bloc = [
      `- **${c.gravite}** — \`${c.fichier}:${String(c.ligne)}\` : ${inerte(c.constat)}`,
      `  - Scénario : ${inerte(c.scenario)}`,
    ]
    const taille = bloc.join('\n').length + 2
    // Tout ou rien, comme un texte trop long : un constat coupé dirait
    // autre chose que ce qui a été écrit.
    if (sansPlace > 0 || taille > place) {
      sansPlace += 1
      continue
    }
    place -= taille
    lignes.push(...bloc)
  }
  if (sansPlace > 0) rejets = { ...rejets, place: (rejets.place ?? 0) + sansPlace }
  const detail = RAISONS.flatMap(([raison, libelle]) => {
    const n = rejets[raison] ?? 0
    return n > 0 ? [`${String(n)} ${libelle}`] : []
  })
  const total = Object.values(rejets).reduce((a, n) => a + n, 0)
  if (total > 0) {
    const s = total > 1 ? 's' : ''
    lignes.push('', `${String(total)} constat${s} écarté${s} : ${detail.join(', ')}.`)
  }
  return lignes.join('\n') + '\n' + PIED
}
