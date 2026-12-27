import { relireLExtrait } from '../core/extraitDeZone.ts'
import { ZONES } from '../core/overpass.ts'
import { pourquoiPerimee, type CachedZone, type SentiersDb } from '../db/database.ts'

/**
 * Au-delà, on passe à Overpass. Jugement (§2), qui ne change rien au calcul :
 * les 3,3 Mo de la Savoie y arrivent dès 0,6 Mbit/s, et un réseau plus lent
 * n'aurait pas mieux avec une réponse trois fois plus lourde.
 */
const DELAI_MS = 45_000

/** Les zones de la liste ; une recherche par numéro ou par ville n'en a pas. */
export function aUnExtrait(zoneKey: string): boolean {
  return ZONES.some((zone) => zone.id === zoneKey)
}

/**
 * L'extrait de cette zone que le site sert, ou `null` (#915).
 *
 * `null` n'est jamais une erreur : recherche par numéro ou par ville, extrait
 * pas encore produit, fichier illisible, réseau muet. L'appelant interroge
 * alors Overpass, comme il l'a toujours fait.
 */
export async function lireLExtraitServi(zoneKey: string): Promise<CachedZone | null> {
  if (!aUnExtrait(zoneKey)) return null
  // Le corps compte autant que l'en-tête : la course couvre les deux.
  const abandon = new AbortController()
  const minuterie = setTimeout(() => {
    abandon.abort()
  }, DELAI_MS)
  try {
    const reponse = await fetch(`${import.meta.env.BASE_URL}data/zones/${zoneKey}.json`, {
      signal: abandon.signal,
    })
    return reponse.ok ? relireLExtrait(await reponse.text(), zoneKey) : null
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
): Promise<CachedZone | undefined> {
  if (copie && pourquoiPerimee(copie, now) === null) return copie
  const extrait = await lireLExtraitServi(zoneKey)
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
