import type { Feature, FeatureCollection, LineString } from 'geojson'
import { polylineLengthMeters, slicePolyline } from './sampling.ts'
import type { Itinerary, LonLat, Sample } from './types.ts'

/**
 * Le réseau balisé du Département, **compté** (#909).
 *
 * Jusqu'ici le PDIPR était un fond : dessiné, jamais compté, parce que ses
 * tronçons n'ont ni nom ni ref et ne forment pas des itinéraires (#87).
 * L'essai du 26/12 sur un corpus réel — 32 sorties, 340 km dans le Rhône — a
 * mesuré ce que ce choix coûte : 21 % de la distance marchée longe le réseau
 * compté, 69 % longe le PDIPR. La personne lisait « 1,5 % de la zone ».
 *
 * Il se compte donc **comme un réseau** : des kilomètres parcourus sur un
 * total, sans prétendre nommer quoi que ce soit.
 *
 * ## Une seule règle d'appariement
 *
 * Le réseau est présenté à `runMatching` sous la forme d'un itinéraire
 * unique, dont chaque tronçon est un chemin. Tolérance, continuité,
 * confirmation de proximité, départage entre voisins : tout est la règle du
 * réseau compté, et aucune n'est réécrite ici (§4ter). Ce module ne décide
 * de rien ; il **lit** ce que l'appariement a décidé.
 *
 * ## Pourquoi les mètres ne viennent pas des échantillons
 *
 * `computeCompletion` compte un pas (100 m) par échantillon. Sur des
 * relations OSM c'est un arrondi sans conséquence ; sur un PDIPR, découpé de
 * poteau en poteau, ce ne l'est plus : le Rhône a 12 623 tronçons de 410 m
 * en moyenne, et un tronçon de 60 m — un seul échantillon — pèserait 100 m.
 * Mesuré : le total passerait de 5 164 km à environ 5 800.
 *
 * La **décision** reste celle des échantillons (quelle part de chaque
 * tronçon est parcourue) ; seule la **mesure** change : chaque tronçon pèse
 * sa longueur réelle. Ce n'est pas un seuil, et rien n'est compté qui ne
 * l'aurait pas été.
 *
 * ## Ce qui reste à part
 *
 * Ces kilomètres n'entrent ni dans le pourcentage de la zone ni dans les
 * réseaux GR, GRP, PR : une source = une couche = son attribution (#87), et
 * un même chemin est souvent à la fois dans OpenStreetMap et dans le PDIPR.
 * Les additionner compterait deux fois.
 */

/**
 * Identifiant de l'itinéraire de calcul. Négatif : les relations OSM sont
 * positives, et cet itinéraire-là ne sort jamais de ce calcul — il n'est ni
 * listé, ni stocké, ni sauvegardé.
 */
const ID_DU_RESEAU = -909

export interface ReseauParcouru {
  doneMeters: number
  totalMeters: number
  pct: number
  /** Les portions parcourues, pour la carte : ce qui est compté, et rien d'autre. */
  parcouru: FeatureCollection<LineString>
}

export function reseauNonParcouru(): ReseauParcouru {
  return {
    doneMeters: 0,
    totalMeters: 0,
    pct: 0,
    parcouru: { type: 'FeatureCollection', features: [] },
  }
}

/**
 * Deux tronçons de même géométrie, dans un sens ou dans l'autre, sont le même
 * chemin. Les jeux qui publient des **itinéraires** en ont beaucoup — mesuré
 * le 26/12 sur les sommets identiques : 31,6 % du linéaire des Côtes-d'Armor,
 * 21,7 % du Gard, 16,1 % de la Haute-Garonne, 0 % du Rhône. Comptés tels
 * quels, un kilomètre marché en vaudrait deux. L'identité est exacte : aucun
 * seuil, et deux tracés qui diffèrent d'un sommet restent deux tronçons.
 */
function cleDeGeometrie(coords: LonLat[]): string {
  const aller = JSON.stringify(coords)
  const retour = JSON.stringify([...coords].reverse())
  return aller < retour ? aller : retour
}

/**
 * Le réseau de fond, sous la forme que `runMatching` sait apparier.
 *
 * ## Le jumeau des tronçons plus courts que le pas
 *
 * L'appariement pose un échantillon tous les `stepMeters` depuis le départ
 * d'un chemin. Un tronçon plus court n'en a qu'un, **à son départ** — donc à
 * un carrefour — et la règle de continuité, qui demande alors « tout le
 * chemin », se contente de ce seul point : une antenne de 62 m jamais marchée
 * était créditée parce que la trace passait à son pied (revue du 26/12 ;
 * 2 812 tronçons sur 12 623 dans le Rhône sont dans ce cas, 134 km).
 *
 * Ces tronçons sont donc présentés deux fois, dans les deux sens : le jumeau
 * (identifiant négatif) pose son échantillon à l'**autre bout**, et
 * `lireLeReseauParcouru` exige les deux. C'est la tolérance et la
 * confirmation de la règle commune, demandées aux deux extrémités — aucun
 * seuil neuf. Ce que ça ne règle pas : une antenne plus courte que la
 * tolérance a ses deux bouts à portée, et reste créditée comme l'est tout ce
 * qui tient dans la tolérance.
 */
export function itineraireDuReseau(
  reseau: FeatureCollection<LineString>,
  fetchedAt: string,
  stepMeters: number,
): Itinerary {
  const vus = new Set<string>()
  const ways: Itinerary['ways'] = []
  reseau.features.forEach((feature, rang) => {
    const coords = feature.geometry.coordinates as LonLat[]
    const cle = cleDeGeometrie(coords)
    if (vus.has(cle)) return
    vus.add(cle)
    // Le rang du tronçon lui sert d'identifiant : il n'en a pas d'autre.
    ways.push({ osmWayId: rang + 1, coords })
    if (polylineLengthMeters(coords) < stepMeters) {
      ways.push({ osmWayId: -(rang + 1), coords: [...coords].reverse() })
    }
  })
  return {
    osmRelationId: ID_DU_RESEAU,
    ref: null,
    name: null,
    network: 'INCONNU',
    ways,
    totalMeters: 0,
    fetchedAt,
  }
}

function trait(coordinates: LonLat[]): Feature<LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates },
  }
}

/**
 * Lit, dans les échantillons appariés, ce qui est parcouru du réseau.
 *
 * Les échantillons d'un tronçon sont contigus, ordonnés, et posés tous les
 * `stepMeters` depuis son départ (`buildSamples`, `sampleWay`) : le k-ième
 * est à k × pas du début. C'est la même lecture que `buildTrailGeoJSON`, à
 * une différence près — un tronçon dont **tous** les échantillons sont faits
 * est peint en entier. Sans cela, un tronçon plus court que le pas, compté,
 * ne serait jamais peint : un chiffre sans preuve sur la carte.
 *
 * Compté et peint ne coïncident donc pas au mètre sur un tronçon parcouru en
 * partie : le compte est une **part** de la longueur réelle (3 échantillons
 * sur 4 d'un tronçon de 399 m : 299 m), le trait va du premier au dernier
 * échantillon fait (200 m). Le trait ne déborde jamais du compte.
 */
export function lireLeReseauParcouru(
  itineraire: Itinerary,
  samples: Sample[],
  stepMeters: number,
): ReseauParcouru {
  const parTroncon = new Map<number, Sample[]>()
  for (const sample of samples) {
    const liste = parTroncon.get(sample.wayId)
    if (liste) liste.push(sample)
    else parTroncon.set(sample.wayId, [sample])
  }

  const lu = reseauNonParcouru()
  for (const way of itineraire.ways) {
    if (way.osmWayId < 0) continue // un jumeau : lu avec son tronçon
    const longueur = polylineLengthMeters(way.coords)
    lu.totalMeters += longueur
    const echantillons = parTroncon.get(way.osmWayId) ?? []
    const jumeau = parTroncon.get(-way.osmWayId)
    if (jumeau?.some((sample) => !sample.done)) continue // l'autre bout manque
    const faits = echantillons.filter((sample) => sample.done).length
    if (faits === 0) continue
    lu.doneMeters += (longueur * faits) / echantillons.length

    if (faits === echantillons.length) {
      lu.parcouru.features.push(trait(way.coords))
      continue
    }
    let debut: number | null = null
    echantillons.forEach((sample, rang) => {
      if (sample.done) debut ??= rang
      const dernier = rang === echantillons.length - 1
      if (debut !== null && (!sample.done || dernier)) {
        const fin = sample.done ? rang : rang - 1
        const portion = slicePolyline(way.coords, debut * stepMeters, fin * stepMeters)
        if (portion.length >= 2) lu.parcouru.features.push(trait(portion))
        debut = null
      }
    })
  }
  lu.pct = lu.totalMeters === 0 ? 0 : (lu.doneMeters / lu.totalMeters) * 100
  return lu
}
