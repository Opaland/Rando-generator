import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * #765 — un seul mot pour ce qu'on a marché : « sortie ». Et un texte d'aide
 * n'envoie pas vers un bouton qui n'existe pas (« Où suis-je ? »).
 *
 * Lu par l'analyseur de TypeScript et non par une expression régulière : le
 * code, lui, garde ses `trace`, et ses commentaires aussi.
 */
interface Texte {
  fichier: string
  ligne: number
  texte: string
}

/** Entités et blancs ramenés à ce qui s'affiche. */
const lisse = (s: string) =>
  s.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

const VISIBLES = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label'])

/** `'trace'`, `'fuite-trace'` : un identifiant, sauf s'il est rendu tel quel. */
const IDENTIFIANT = /^[a-z0-9_:./-]*$/

/** Remonte `n > 1 ? 'traces' : 'trace'` jusqu'à ce qui l'affiche. */
function estRendu(noeud: ts.Node): boolean {
  let enfant = noeud
  let parent = noeud.parent
  while (
    ts.isParenthesizedExpression(parent) ||
    (ts.isConditionalExpression(parent) && parent.condition !== enfant) ||
    (ts.isBinaryExpression(parent) && parent.right === enfant)
  ) {
    enfant = parent
    parent = parent.parent
  }
  if (ts.isTemplateSpan(parent)) return true
  if (ts.isJsxExpression(parent)) parent = parent.parent
  if (ts.isJsxAttribute(parent)) return VISIBLES.has(parent.name.getText())
  return ts.isJsxElement(parent) || ts.isJsxFragment(parent)
}

function textesDuCode(fichier: string, source: string): Texte[] {
  const arbre = ts.createSourceFile(
    fichier,
    source,
    ts.ScriptTarget.Latest,
    true,
    fichier.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const trouves: Texte[] = []
  const visiter = (n: ts.Node) => {
    const litteral =
      ts.isStringLiteralLike(n) ||
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n)
    if (
      ts.isJsxText(n) ||
      (litteral &&
        !ts.isImportDeclaration(n.parent) &&
        (!IDENTIFIANT.test(n.text) || estRendu(n)))
    ) {
      // Le blanc de tête d'un texte JSX compte : sa ligne est celle du mot.
      const debut = ts.isJsxText(n) ? n.pos + (/\S/.exec(n.text)?.index ?? 0) : n.getStart()
      trouves.push({
        fichier,
        ligne: arbre.getLineAndCharacterOfPosition(debut).line + 1,
        texte: ts.isJsxText(n) ? n.text.trimStart() : n.text,
      })
    }
    ts.forEachChild(n, visiter)
  }
  visiter(arbre)
  return trouves
}

/** Page ou manifeste : tout, hors commentaires, styles et scripts. */
function textesDeLaPage(fichier: string, source: string): Texte[] {
  return source
    .replace(/<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1>/g, (bloc) =>
      bloc.replace(/[^\n]/g, ''),
    )
    .split('\n')
    .map((texte, i) => ({ fichier, ligne: i + 1, texte }))
}

const MOT = /(?<!\p{L})traces?(?!\p{L})/giu

/** Ce qui a le droit de dire « trace », et pourquoi. */
const EXCEPTIONS = [
  {
    fichier: 'src/core/redactionClaude.ts',
    extrait: 'Les zones sont celles que les traces approchent',
    raison: 'consigne envoyée à Claude, jamais affichée',
  },
]

function tracesDans(textes: Texte[]): string[] {
  return textes
    .filter(
      (t) =>
        !EXCEPTIONS.some((e) => e.fichier === t.fichier && t.texte.includes(e.extrait)),
    )
    .flatMap((t) =>
      [...t.texte.matchAll(MOT)].map((m) => {
        const ligne = t.ligne + t.texte.slice(0, m.index).split('\n').length - 1
        const autour = t.texte.slice(Math.max(0, m.index - 30), m.index + 30)
        return `${t.fichier}:${String(ligne)} « ${lisse(autour)} »`
      }),
    )
}

/**
 * Une consigne qui cite une commande : « activez « X » », « dans « X » ».
 * Le lien vers strava.com est à part : ces libellés-là sont les leurs.
 */
const RENVOI =
  /(?<!\p{L})(?:activez|touchez|ouvrez|cliquez|appuyez|choisissez|utilisez|dans|sous|avec|section|bouton|lien)(?:\s+(?:sur|dans))?\s*«\s*([^»]+?)\s*»/giu
const HORS_DE_L_APPLICATION = 'src/components/VenirDeStrava.tsx'
/** Un bouton de Safari, pas de Sentiers : la marche à suivre sur iPhone. */
const BOUTON_DU_NAVIGATEUR = { fichier: 'src/components/InstallButton.tsx', cite: 'Partager' }

function renvoisSansCible(textes: Texte[]): string[] {
  const libelles = textes.map((t) => lisse(t.texte))
  return textes
    .filter((t) => t.fichier !== HORS_DE_L_APPLICATION)
    .flatMap((t) =>
      [...lisse(t.texte).matchAll(RENVOI)]
        .map((m) => m[1] ?? '')
        .filter(
          (cite) =>
            t.fichier !== BOUTON_DU_NAVIGATEUR.fichier || cite !== BOUTON_DU_NAVIGATEUR.cite,
        )
        // « Signaler un problème » cite le début de « Signaler un problème sur… ».
        .filter((cite) => !libelles.some((l) => l === cite || l.startsWith(`${cite} `)))
        .map((cite) => `${t.fichier}:${String(t.ligne)} « ${cite} »`),
    )
}

const code = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .map((f) => `src/${f.replaceAll('\\', '/')}`)
  .filter((f) => /\.tsx?$/.test(f))
  .flatMap((f) => textesDuCode(f, readFileSync(f, 'utf8')))
const pages = ['index.html', 'public/pourquoi.html', 'public/manifest.webmanifest'].flatMap(
  (f) => textesDeLaPage(f, readFileSync(f, 'utf8')),
)

describe('« sortie » partout, « trace » nulle part (#765)', () => {
  it('aucun texte affiché ne dit « trace »', () => {
    expect(tracesDans([...code, ...pages])).toEqual([])
  })

  it('les exceptions servent encore', () => {
    for (const { fichier, extrait, raison } of EXCEPTIONS) {
      expect(
        code.some((t) => t.fichier === fichier && t.texte.includes(extrait)),
        `exception périmée : ${raison}`,
      ).toBe(true)
    }
  })

  it.each([
    ['un texte JSX', '<p>\n  Vos traces restent ici.\n</p>', 2],
    ['un pluriel calculé', "<p>{n > 1 ? 'traces' : 'x'}</p>", 1],
    ['un gabarit', '<p>{`${n} ${n > 1 ? "x" : "trace"}`}</p>', 1],
    ['un libellé lu à voix haute', '<b aria-label="trace" />', 1],
  ])('voit %s', (_, source, ligne) => {
    const vus = tracesDans(textesDuCode('a.tsx', source))
    expect(vus).toHaveLength(1)
    expect(vus[0]).toMatch(new RegExp(`^a\\.tsx:${String(ligne)} `))
  })

  it('laisse le code, « tracé » et « tracer »', () => {
    const source =
      '/* vos traces */ <p data-testid="fuite-trace">Le tracé, à tracer{f("trace")}</p>'
    expect(tracesDans(textesDuCode('a.tsx', source))).toEqual([])
  })
})

describe('un texte d’aide cite un libellé qui existe (#765)', () => {
  it('dans toute l’application', () => {
    expect(renvoisSansCible(code)).toEqual([])
  })

  it('aurait attrapé « Où suis-je ? »', () => {
    const aide = (cite: string) =>
      textesDuCode('aide.tsx', `<p>Position inconnue : activez « ${cite} » sur la carte.</p>`)
    expect(renvoisSansCible([...code, ...aide('Où suis-je ?')])).toEqual([
      'aide.tsx:1 « Où suis-je ? »',
    ])
    expect(renvoisSansCible([...code, ...aide('Ma position')])).toEqual([])
  })
})
