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
})
