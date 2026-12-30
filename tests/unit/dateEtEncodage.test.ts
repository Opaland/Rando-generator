// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { parseGpx } from '../../src/core/gpx.ts'
import { texteDuFichier } from '../../src/core/encodageDuTexte.ts'
import { lireItineraires, parseTraceFile } from '../../src/store/lecture.ts'

const gpx = (metadata: string, ...heures: string[]) =>
  `<gpx version="1.1"><metadata>${metadata}</metadata><trk><trkseg>${heures
    .map((h, i) => `<trkpt lat="45.4" lon="${String(4.5 + i / 1000)}">${h && `<time>${h}</time>`}</trkpt>`)
    .join('')}</trkseg></trk></gpx>`
const dateDe = (texte: string) => parseGpx(texte, new DOMParser()).date

describe('la date d’une sortie GPX', () => {
  it('est celle de la marche, pas celle de l’export du fichier', () => {
    // BaseCamp écrit l'heure de l'export dans <metadata>.
    expect(
      dateDe(gpx('<time>2026-12-29T20:00:00Z</time>', '2025-07-14T08:00:00Z', '2025-07-14T08:01:00Z')),
    ).toBe('2025-07-14T08:00:00Z')
  })

  it('reste celle des métadonnées quand aucun point n’a d’heure', () => {
    expect(dateDe(gpx('<time>2025-07-14T08:00:00Z</time>', '', ''))).toBe('2025-07-14T08:00:00Z')
  })

  it.each(['0001-01-01T00:00:00Z', '1970-01-01T00:00:00Z'])(
    'n’est pas %s, l’heure vide d’un logiciel',
    (vide) => {
      expect(dateDe(gpx(`<time>${vide}</time>`, vide, vide))).toBeNull()
      expect(dateDe(gpx('<time>2025-07-14T08:00:00Z</time>', vide, vide))).toBe('2025-07-14T08:00:00Z')
    },
  )
})

function utf16(texte: string, gros: boolean, marque: boolean): ArrayBuffer {
  const unites = (marque ? '\uFEFF' : '') + texte
  const vue = new DataView(new ArrayBuffer(unites.length * 2))
  for (let i = 0; i < unites.length; i++) vue.setUint16(i * 2, unites.charCodeAt(i), !gros)
  return vue.buffer
}

describe('un fichier qui n’est pas en UTF-8', () => {
  const texte = `<?xml version="1.0" encoding="UTF-16"?>${gpx('', '', '')}`

  it.each([
    [false, true],
    [true, true],
    [false, false],
    [true, false],
  ])('UTF-16, gros-boutien %s, marque %s', async (gros, marque) => {
    const lu = await parseTraceFile(new File([utf16(texte, gros, marque)], 'a.gpx'))
    expect(lu.points).toHaveLength(2)
  })

  it('l’encodage déclaré par le XML est suivi : la source garde ses accents', async () => {
    const latin = `<?xml version="1.0" encoding="ISO-8859-1"?>${gpx(
      '<copyright author="D\u00e9partement"><license>LO</license></copyright>', '', '')}`
    const octets = Uint8Array.from(latin, (c) => c.charCodeAt(0))
    const { source } = await lireItineraires(new File([octets], 'a.gpx'))
    expect(source?.author).toBe('Département')
  })

  it.each(['UTF-16', 'inconnu-42'])('une déclaration « %s » qui ment n’empêche pas de lire', (e) => {
    const dit = `<?xml version="1.0" encoding="${e}"?><gpx>été</gpx>`
    expect(texteDuFichier(new TextEncoder().encode(dit).buffer)).toBe(dit)
  })
})
