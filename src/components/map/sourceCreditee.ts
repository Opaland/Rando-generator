import type { FeatureCollection } from 'geojson'
import { ecartDesTraces } from '../../core/ecartDesTraces.ts'
import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'

/** Les dernières données demandées pour chaque source, pour les reposer. */
const derniere = new WeakMap<MaplibreMap, Map<string, FeatureCollection>>()

/**
 * Ce que chaque source montre à coup sûr. Oublié à chaque `style.load` : au
 * repli du fond de carte, `setStyle` vide la source **sans la recréer**, et un
 * envoi partiel laisserait la carte sans tracés (revue du 30/12).
 */
const enPlace = new WeakMap<GeoJSONSource, FeatureCollection>()

type Chemins = Parameters<typeof ecartDesTraces>[0]

/** N'envoie que ce qui change, quand la source sait nommer ses chemins. */
function envoyer(map: MaplibreMap, source: GeoJSONSource, donnees: FeatureCollection): void {
  const avant = enPlace.get(source)
  const ecart =
    avant && source.promoteId === 'wayId'
      ? ecartDesTraces(avant.features as unknown as Chemins, donnees.features as unknown as Chemins)
      : null
  if (!avant) map.once('style.load', () => enPlace.delete(source))
  enPlace.set(source, donnees)
  if (ecart) void source.updateData(ecart)
  else void source.setData(donnees)
}

/**
 * Une source recréée pendant qu'elle chargeait perd parfois ses données : le
 * témoin les annonce, la carte n'en a aucune (#847, une fois sur trois au
 * rechargement d'un petit jeu). Au repos, une source vide à tort se repose.
 */
function reposerSiPerdues(map: MaplibreMap, id: string): void {
  map.once('idle', () => {
    const donnees = derniere.get(map)?.get(id)
    if (!donnees?.features.length || map.querySourceFeatures(id).length > 0) return
    void map.getSource<GeoJSONSource>(id)?.setData(donnees)
  })
}

/**
 * Pose des données sur une source GeoJSON de la carte, avec le crédit de
 * leur producteur (#668 pour le PDIPR, #676 pour les boucles de la
 * Métropole et le GR Nord).
 *
 * ## Pourquoi recréer la source
 *
 * Le contrôle d'attribution de MapLibre relit l'`attribution` de chaque
 * source **utilisée** — c'est-à-dire qu'une couche visible lit — à chaque
 * `styledata` : porté par la source qui peint les données, un crédit suit
 * ce qui est peint sans réécrire celui du fond de carte (dont l'API publique
 * ne permet pas non plus de changer l'attribution). Mais une source GeoJSON
 * ne laisse pas changer son attribution après sa création — d'où les
 * couches retirées, la source recréée, et les couches reposées **au même
 * rang** : `trails` en a plusieurs, et l'ordre des couches est l'ordre de
 * peinture.
 *
 * Quand l'attribution n'a pas changé, ce n'est qu'un `setData` : le cas de
 * presque chaque appel.
 */
export function poserUneSourceCreditee(
  map: MaplibreMap,
  id: string,
  donnees: FeatureCollection,
  attribution: string | null,
): void {
  const source = map.getSource<GeoJSONSource>(id)
  if (!source) return
  const parSource = derniere.get(map) ?? new Map<string, FeatureCollection>()
  derniere.set(map, parSource.set(id, donnees))
  // Typée `string`, absente en vrai quand la source n'en a pas reçu.
  const actuelle = (source.attribution as string | undefined) ?? null
  if (actuelle === attribution) {
    envoyer(map, source, donnees)
    return
  }
  const couches = map.getStyle().layers
  const siennes = couches.flatMap((couche, rang) => {
    if (!('source' in couche) || couche.source !== id) return []
    // Le repère est la première couche suivante qui **reste** : une couche
    // de la même source sera retirée, on ne peut pas se poser devant elle.
    const repere = couches.slice(rang + 1).find((c) => !('source' in c) || c.source !== id)
    return [{ couche, avant: repere?.id }]
  })
  for (const { couche } of siennes) map.removeLayer(couche.id)
  map.removeSource(id)
  map.addSource(id, {
    type: 'geojson',
    data: donnees,
    // Pas dans `enPlace` : elle peut les perdre (ci-dessus), le prochain envoi
    // sera donc entier.
    ...(source.promoteId ? { promoteId: source.promoteId } : {}),
    ...(attribution === null ? {} : { attribution }),
  })
  // Dans l'ordre d'origine, chacune devant le même repère : l'ordre relatif
  // des couches de la source se reconstitue.
  for (const { couche, avant } of siennes) map.addLayer(couche, avant)
  reposerSiPerdues(map, id)
}
