import { relireLExtrait, tailleAnnoncee } from '../core/extraitDeZone.ts'
import { ZONES } from '../core/overpass.ts'
import { pourquoiPerimee, type CachedZone, type SentiersDb } from '../db/database.ts'

/**
 * Le silence au bout duquel on passe à Overpass (#1111). Jugement (§2), qui ne
 * change rien au calcul. Tant que des octets arrivent, on attend : Overpass
 * rend une réponse bien plus lourde, un réseau lent n'y gagnerait rien.
 *
 * Écartés : un délai sur la durée totale (45 s, l'ancien : il jetait un extrait
 * presque arrivé), et moins de 20 s, qu'un tunnel ou un col suffit à dépasser.
 */
const SILENCE_MS = 20_000

/** Les zones de la liste ; une recherche par numéro ou par ville n'en a pas. */
export function aUnExtrait(zoneKey: string): boolean {
  return ZONES.some((zone) => zone.id === zoneKey)
}

/**
 * Ce qui est reçu, à chaque morceau ; rendre `false` arrête le téléchargement.
 * Sans plafond de durée, l'extrait d'une zone quittée prendrait sinon tout le
 * débit de la suivante (#1111).
 */
type OnOctets = (recus: number, total: number | null) => boolean

/** L'en-tête qui annonce la taille tient dans ces premiers caractères. */
const EN_TETE = 64

/** Le corps, morceau par morceau : chacun prouve que le réseau répond encore. */
async function lireEnSuivant(
  reponse: Response,
  onOctets: (recus: number, total: number | null) => void,
): Promise<string> {
  const lecteur = reponse.body?.getReader()
  if (!lecteur) return reponse.text()
  const decodeur = new TextDecoder()
  let texte = ''
  let recus = 0
  let total: number | null = null
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) return texte + decodeur.decode()
    recus += value.byteLength
    const enTete = texte.length < EN_TETE
    texte += decodeur.decode(value, { stream: true })
    if (enTete) total = tailleAnnoncee(texte.slice(0, EN_TETE))
    onOctets(recus, total)
  }
}

/**
 * L'extrait de cette zone que le site sert, ou `null` (#915).
 *
 * `null` n'est jamais une erreur : recherche par numéro ou par ville, extrait
 * pas encore produit, fichier illisible, réseau muet. L'appelant interroge
 * alors Overpass, comme il l'a toujours fait.
 */
async function lireLExtraitServi(
  zoneKey: string,
  onOctets: OnOctets = () => true,
): Promise<CachedZone | null> {
  if (!aUnExtrait(zoneKey)) return null
  // Le corps compte autant que l'en-tête : la minuterie couvre les deux.
  const abandon = new AbortController()
  let minuterie: ReturnType<typeof setTimeout> | undefined
  const guetterLeSilence = () => {
    clearTimeout(minuterie)
    minuterie = setTimeout(() => {
      abandon.abort()
    }, SILENCE_MS)
  }
  guetterLeSilence()
  try {
    const reponse = await fetch(`${import.meta.env.BASE_URL}data/zones/${zoneKey}.json`, {
      signal: abandon.signal,
    })
    if (!reponse.ok) return null
    guetterLeSilence()
    const texte = await lireEnSuivant(reponse, (recus, total) => {
      guetterLeSilence()
      if (!onOctets(recus, total)) abandon.abort()
    })
    return relireLExtrait(texte, zoneKey)
  } catch {
    return null
  } finally {
    clearTimeout(minuterie)
  }
}

/**
 * La copie à montrer : celle de l'appareil si elle répond encore, sinon
 * l'extrait du site, rangé au passage pour le hors-ligne.
 *
 * Un extrait de plus de trente jours est rendu, et rangé, seulement si
 * l'appareil n'a rien : l'appelant le voit périmé, interroge Overpass, et ne
 * s'y rabat qu'en cas de panne. Rangé, parce que la zone montrée devient celle
 * qu'on rouvre au démarrage. D'un autre schéma, il ne sert à rien.
 */
export async function copieOuExtrait(
  zoneKey: string,
  copie: CachedZone | undefined,
  now: string,
  baseOuverte: () => Promise<SentiersDb | null>,
  onOctets?: OnOctets,
): Promise<CachedZone | undefined> {
  if (copie && pourquoiPerimee(copie, now) === null) return copie
  const extrait = await lireLExtraitServi(zoneKey, onOctets)
  if (!extrait) return copie
  const defaut = pourquoiPerimee(extrait, now)
  if (defaut !== null && (copie || defaut !== 'age')) return copie
  try {
    await (await baseOuverte())?.saveZone(extrait)
  } catch {
    // Quota dépassé : la zone se montre quand même, elle sera relue du site.
  }
  return extrait
}
