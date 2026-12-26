import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Le hook de démarrage annonce l'état de `main`. Le 26/12, il a ouvert la
 * session par « Déploiement de main EN ÉCHEC » alors que rien n'avait
 * échoué : la CI tournait encore. `gh run list --json conclusion` rend une
 * chaîne **vide** pour un run en cours, pas `null`, et le filtre ne
 * connaissait que `null`. Un garde-fou qui crie à tort apprend à ne plus
 * l'écouter — et une routine qui le croit s'arrête pour rien.
 *
 * Le hook est lancé ici tel quel, avec un faux `gh` devant lui dans le PATH.
 * Le faux respecte `--limit`, comme le vrai : sans cela, le dernier test
 * passerait sur un hook qui ne demande que trois runs.
 */
const HOOK = join(process.cwd(), '.claude/hooks/etat-deploiement.sh')

interface Run {
  name: string
  conclusion: string | null
  headSha: string
  createdAt: string
}

function annonce(runs: Run[]): string {
  const dossier = mkdtempSync(join(tmpdir(), 'faux-gh-'))
  const fauxGh = join(dossier, 'gh')
  writeFileSync(join(dossier, 'runs.json'), JSON.stringify(runs))
  writeFileSync(
    fauxGh,
    [
      '#!/usr/bin/env bash',
      'limite=30',
      'while [ $# -gt 0 ]; do',
      '  if [ "$1" = "--limit" ]; then limite=$2; shift; fi',
      '  shift',
      'done',
      `jq -c --argjson n "$limite" '.[:$n]' "${join(dossier, 'runs.json')}"`,
      '',
    ].join('\n'),
  )
  chmodSync(fauxGh, 0o755)
  const sortie = execFileSync('bash', [HOOK], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dossier}:${process.env.PATH ?? ''}` },
  })
  const lu = JSON.parse(sortie) as { hookSpecificOutput: { additionalContext: string } }
  return lu.hookSpecificOutput.additionalContext
}

const run = (name: string, conclusion: string | null, createdAt: string): Run => ({
  name,
  conclusion,
  headSha: 'abc1234',
  createdAt,
})

describe('etat-deploiement.sh', () => {
  it('un run en cours (conclusion vide) n’est pas un échec', () => {
    const texte = annonce([
      run('Relecture Claude', 'success', '2026-12-26T08:42:38Z'),
      run('CI', '', '2026-12-26T08:32:55Z'),
      run('Déploiement GitHub Pages', 'success', '2026-12-26T08:32:55Z'),
    ])
    expect(texte).not.toContain('EN ÉCHEC')
    expect(texte).toContain('CI: en cours')
  })

  it('un run en cours rendu `null` non plus', () => {
    const texte = annonce([run('CI', null, '2026-12-26T08:32:55Z')])
    expect(texte).not.toContain('EN ÉCHEC')
    expect(texte).toContain('CI: en cours')
  })

  it('un échec est annoncé, et nommé', () => {
    const texte = annonce([
      run('CI', 'failure', '2026-12-26T08:32:55Z'),
      run('Déploiement GitHub Pages', 'success', '2026-12-26T08:32:55Z'),
    ])
    expect(texte).toContain('EN ÉCHEC')
    expect(texte).toContain('CI: failure')
  })

  it('le séparateur du résumé arrive entier (pas d’octet orphelin)', () => {
    const texte = annonce([
      run('CI', 'success', '2026-12-26T08:32:55Z'),
      run('Déploiement GitHub Pages', 'success', '2026-12-26T08:32:55Z'),
    ])
    expect(texte).toContain('CI: success · Déploiement GitHub Pages: success')
    expect(texte).not.toContain('\uFFFD')
  })

  it('seul le dernier run de chaque workflow compte : un échec réparé depuis n’est plus rouge', () => {
    const texte = annonce([
      run('CI', 'success', '2026-12-26T09:00:00Z'),
      run('CI', 'failure', '2026-12-26T08:00:00Z'),
    ])
    expect(texte).not.toContain('EN ÉCHEC')
  })

  it('un déploiement en échec reste rouge derrière des runs plus récents d’autres workflows', () => {
    const texte = annonce([
      run('Relecture Claude', 'success', '2026-12-26T09:03:00Z'),
      run('Relecture Claude', 'success', '2026-12-26T09:02:00Z'),
      run('Relecture Claude', 'success', '2026-12-26T09:01:00Z'),
      run('Déploiement GitHub Pages', 'failure', '2026-12-26T08:00:00Z'),
    ])
    expect(texte).toContain('EN ÉCHEC')
  })
})
