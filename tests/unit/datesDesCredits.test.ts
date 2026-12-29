import { closeSync, openSync, readdirSync, readSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { jeuPdiprPour } from '../../src/core/pdipr.ts'
import * as attribution from '../../src/lib/attribution.ts'
import type { Credit } from '../../src/lib/attribution.ts'

/**
 * La Licence Ouverte demande « la date de dernière mise à jour » de
 * l'information réutilisée (#1057) : elle est dans le nom de chaque
 * Département. Les crédits sont lus sur les exports du module, pour qu'un
 * Département neuf ne puisse pas manquer à une liste recopiée (§4ter).
 */

/** Les Départements dont la date n'est pas connue, et pourquoi (relevé du 29/12). */
const SANS_DATE: Readonly<Record<string, string>> = {
  DEPARTEMENT_ISERE:
    'le portail réécrit sa date de modification chaque nuit : elle est postérieure à notre extraction',
  DEPARTEMENT_HAUTE_GARONNE:
    'le portail ne donne que la date de son dernier traitement, postérieure à notre extraction',
  DEPARTEMENT_RHONE: 'fichier reçu par courriel le 06/11, sans métadonnées',
  DEPARTEMENT_LOIRE_ATLANTIQUE:
    'le portail dit 04/01/2021, mais des fiches du jeu ont été créées jusqu’au 23/05/2024',
}

const DATE_FINALE = / - (\d{2})\/(\d{2})\/(\d{4})$/

const departements = Object.entries(attribution).filter(([nom]) =>
  nom.startsWith('DEPARTEMENT_'),
) as [string, Credit][]

/** La date du crédit en AAAA-MM-JJ, ou `null` si elle manque ou n'existe pas au calendrier. */
function dateDuCredit(credit: Credit): string | null {
  const lue = DATE_FINALE.exec(credit.qui)
  if (!lue) return null
  const iso = `${lue[3]}-${lue[2]}-${lue[1]}`
  const date = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null
}

/** Le jour de notre extraction, lu en tête du fichier embarqué (ils sont gros). */
function extraitLe(fichier: string): string | undefined {
  const tete = Buffer.alloc(1024)
  const descripteur = openSync(`public/data/${fichier}`, 'r')
  try {
    readSync(descripteur, tete, 0, tete.length, 0)
  } finally {
    closeSync(descripteur)
  }
  return /"extrait":"(\d{4}-\d{2}-\d{2})"/.exec(tete.toString('utf8'))?.[1]
}

describe('la date de mise à jour dans le crédit des Départements', () => {
  const enLicenceOuverte = departements.filter(([, credit]) =>
    credit.licence?.startsWith('Licence Ouverte'),
  )

  it('trouve les crédits à vérifier', () => {
    expect(enLicenceOuverte.length).toBeGreaterThan(20)
  })

  it.each(enLicenceOuverte.filter(([nom]) => !(nom in SANS_DATE)))(
    '%s porte une date',
    (_nom, credit) => {
      expect(dateDuCredit(credit), credit.qui).not.toBeNull()
    },
  )

  // Une exception devenue inutile doit sortir de la liste.
  it.each(Object.keys(SANS_DATE))('%s est encore sans date', (nom) => {
    const credit = departements.find(([autre]) => autre === nom)?.[1]
    expect(credit, 'crédit inconnu').toBeDefined()
    expect(credit?.qui).not.toMatch(/\d{2}\/\d{2}\/\d{4}/)
  })

  const fichiers = readdirSync('public/data').filter((f) => /^pdipr-.+\.json$/.test(f))

  it.each(fichiers)('%s : la date du crédit ne dépasse pas l’extraction', (fichier) => {
    const credit = jeuPdiprPour(fichier.slice('pdipr-'.length, -'.json'.length))?.credit
    const extrait = extraitLe(fichier)
    expect(credit, 'aucun jeu pour ce fichier').toBeDefined()
    expect(extrait, 'extraction non datée').toBeDefined()
    const date = credit ? dateDuCredit(credit) : null
    if (date && extrait) expect(date <= extrait, `${date} > ${extrait}`).toBe(true)
  })
})
