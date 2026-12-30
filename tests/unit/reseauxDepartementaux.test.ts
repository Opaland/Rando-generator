import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ReseauxDepartementaux } from '../../src/components/ReseauxDepartementaux.tsx'

describe('« Données et licences », réseaux départementaux', () => {
  /*
    La fiche du Finistère impose « Source : Conseil départemental du
    Finistère - date » sur tout document de diffusion. La carte la montrait,
    cette liste l'avait perdue (relecture adverse, 26/12).
  */
  it('garde ce qui précède le nom du producteur, « Source : » du Finistère', () => {
    const html = renderToStaticMarkup(createElement(ReseauxDepartementaux))
    const texte = html.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ')
    expect(texte).toContain('© Source : Conseil départemental du Finistère - 02/02/2024')
  })

  it('n’attribue pas les « Balades vertes » au plan départemental, et le garde aux autres', () => {
    const html = renderToStaticMarkup(createElement(ReseauxDepartementaux))
    const lignes = html.split('</li>').map((l) => l.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' '))
    const ligne = (debut: string) => lignes.find((l) => l.startsWith(debut))
    expect(ligne('En Saône-et-Loire')).toContain('« Balades vertes » du Département (© Département de Saône-et-Loire')
    expect(ligne('Dans le Loiret')).toContain('(son plan des itinéraires de promenade et de randonnée, © ')
  })
})
