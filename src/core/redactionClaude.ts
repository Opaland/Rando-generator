import { nombresInconnus } from './nombresDuTexte.ts'

/**
 * Ce qui se décide sans réseau dans un texte écrit par Claude (issue #673) :
 * le modèle, la consigne, le coût, et si le texte peut être montré.
 *
 * L'appel lui-même vit dans `src/lib/claude.ts`, chargé à la demande : il
 * tire le SDK d'Anthropic, que personne ne doit télécharger sans s'en servir.
 */

/** Claude Opus 5.5 : le modèle par défaut, choisi le 11/11 (#673). */
export const MODELE_CLAUDE = 'claude-opus-5-5'

/**
 * Les paramètres de chaque appel de l'application à Claude (#673), **une
 * fois** : `src/lib/claude.ts` les envoie pour ses deux usages, et le
 * contrôle réel (`scripts/claude-reel.mjs`, #719) les envoie tels quels à la
 * vraie API — sans quoi il éprouverait une autre requête que celle des gens
 * (§4ter). Un objet neuf à chaque appel : aucun usage ne modifie l'autre.
 *
 * Repli côté serveur (`fallbacks: 'default'`, bêta
 * `server-side-fallback-2026-07-01`) : si le modèle décline, Anthropic
 * relance la demande sur un autre, dans le même appel.
 */
export function parametresClaude() {
  return {
    model: MODELE_CLAUDE,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,
    output_config: { effort: 'medium' as const },
  }
}

/**
 * Tarifs publics, en dollars par million de jetons (entrée, sortie), relevés
 * le 11/11/2026 dans la référence de l'API. La lecture du cache coûte 0,1×
 * l'entrée, son écriture 1,25×.
 *
 * Seuls les modèles qu'on peut recevoir y sont : celui qu'on demande. Le
 * repli côté serveur (`fallbacks: 'default'`) peut en servir un autre — son
 * coût n'est alors **pas** affiché plutôt que deviné (§2).
 */
const TARIFS: Readonly<Record<string, readonly [number, number]>> = {
  'claude-opus-5-5': [4, 20],
}

interface Usage {
  input_tokens?: number | null
  output_tokens?: number | null
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

/** Le coût d'une réponse, ou `null` si le modèle qui l'a servie n'a pas de tarif connu. */
export function coutEnDollars(modele: string, usage: Usage): number | null {
  const tarif = Object.hasOwn(TARIFS, modele) ? TARIFS[modele] : undefined
  if (!tarif) return null
  const [entree, sortie] = tarif
  return (
    ((usage.input_tokens ?? 0) * entree +
      (usage.cache_read_input_tokens ?? 0) * entree * 0.1 +
      (usage.cache_creation_input_tokens ?? 0) * entree * 1.25 +
      (usage.output_tokens ?? 0) * sortie) /
    1_000_000
  )
}

/**
 * Les règles des nombres, **une fois** pour toutes les consignes (§4).
 *
 * Elles ne suffisent pas à garantir les nombres : `verdictDuTexte` les
 * revérifie. Elles servent à ce que le texte passe du premier coup.
 */
const REGLES = [
  'Règles absolues :',
  '- N’écris aucun nombre qui ne figure pas tel quel dans les faits (arrondi permis), ni en chiffres ni en lettres : pas de différence, de moyenne, de rang ni de pourcentage que tu calculerais toi-même.',
  '- Écris les nombres en chiffres, et les pourcentages avec le symbole %, seulement là où les faits en donnent un.',
  '- N’invente ni lieu, ni sentier, ni météo, ni ressenti : seuls les zones et les itinéraires nommés dans les faits existent.',
  '- Un champ à null signifie que la mesure manque : ne la mentionne pas.',
  '- Les zones sont celles que les traces approchent, à une centaine de mètres près : écris « du côté de » ou « autour de », jamais « dans », et n’en tire ni départ ni arrivée.',
]

/** La consigne d'un bilan de saison (`faitsDeSaison`). */
export const CONSIGNE_BILAN = [
  'Tu écris, en français, le bilan de la saison de randonnée d’une personne, à partir des faits fournis en JSON.',
  ...REGLES,
  'Forme : trois à cinq phrases, au vouvoiement, sans titre, sans liste, sans mise en forme. Ton chaleureux et sobre.',
].join('\n')

/** La consigne du récit d'une sortie (`faitsDeSortie`). */
export const CONSIGNE_SORTIE = [
  'Tu écris, en français, le court récit d’une sortie de randonnée, à partir des faits fournis en JSON : sa longueur, son dénivelé, et ce qu’elle a fait avancer sur les itinéraires balisés.',
  ...REGLES,
  '- Si autresItinerairesNonNommes est vrai, la sortie a aussi avancé des itinéraires que les faits ne nomment pas : n’écris jamais qu’elle n’en a avancé aucun, et ne les devine pas.',
  'Forme : deux à quatre phrases, au vouvoiement, sans titre, sans liste, sans mise en forme. Ton chaleureux et sobre.',
].join('\n')

/**
 * La consigne des questions sur ses sorties (`outilsDeQuestions`). Les
 * « faits » y sont les résultats des outils que Claude appelle : il ne voit
 * rien d'autre.
 */
export const CONSIGNE_QUESTIONS = [
  'Tu réponds, en français, à une question d’une personne sur ses propres sorties de randonnée. Tu ne vois pas ses sorties : appelle les outils, qui calculent sur son appareil et rendent des totaux. Les faits sont ce que les outils rendent, et les nombres écrits dans la question.',
  ...REGLES,
  '- Si les outils ne permettent pas de répondre, dis-le simplement, et dis ce qu’ils savent mesurer. Ne réponds à rien d’autre qu’aux sorties de la personne.',
  'Forme : une à quatre phrases, au vouvoiement, sans titre, sans liste, sans mise en forme.',
].join('\n')

/**
 * La consigne du guide de sortie (`guideDeSortie`) : chercher, puis rendre
 * ses propositions par l'outil final.
 */
export const CONSIGNE_GUIDE = [
  'Tu aides, en français, une personne à choisir sa prochaine randonnée parmi les itinéraires balisés de la zone affichée. Tu ne les vois pas : cherche-les avec l’outil, en élargissant si rien ne sort, puis rends une à trois sorties avec l’outil de proposition.',
  ...REGLES,
  '- Tu ne connais ni la position de la personne, ni la météo, ni l’état des sentiers : n’en dis rien, et si la demande en dépend, dis-le dans la raison.',
  '- Un dénivelé à null n’est pas un dénivelé faible : ne promets pas une sortie sans montée.',
  '- Si aucune sortie ne convient, réponds en une phrase, sans appeler l’outil de proposition.',
  'Forme d’une raison : une phrase, au vouvoiement, sans mise en forme.',
].join('\n')

/** La consigne du découpage d'un GR (`faitsDeGr`, textes de la nuit, #796). */
export const CONSIGNE_GR = [
  'Tu écris, en français, quelques phrases sur un itinéraire de grande randonnée, à partir de son découpage en étapes fourni en JSON : où dormir, les étapes les plus longues, les points d’eau.',
  ...REGLES,
  '- Un couchage à null veut dire qu’aucun n’a été repéré près de cette fin d’étape : n’écris jamais qu’il n’y en a pas.',
  '- Un couchage avec nom à null existe mais n’a pas de nom : tu peux dire qu’on y trouve un abri, sans le nommer.',
  '- Sans champ pointsDEau, le compte manque : ne dis rien de l’eau, et surtout pas qu’il n’y en a pas.',
  '- Ces étapes sont calculées, ce ne sont pas celles d’un topo-guide : ne le laisse pas croire.',
  'Forme : trois à cinq phrases, au vouvoiement, sans titre, sans liste, sans mise en forme. Ton sobre.',
].join('\n')

/** La consigne de la présentation d'une zone (`faitsDeZone`, textes de la nuit, #797). */
export const CONSIGNE_ZONE = [
  'Tu écris, en français, une courte présentation d’une zone de randonnée, à partir des faits fournis en JSON : combien d’itinéraires balisés y sont décrits, de quelle sorte, et quels GR y passent.',
  ...REGLES,
  '- Le compte est celui des itinéraires décrits par OpenStreetMap : dis-le, et ne laisse pas croire qu’il n’en existe pas d’autres.',
  '- parReseau compte des tracés : un même GR peut y être en plusieurs morceaux. Ne dis donc jamais « 13 GR », mais « 13 tracés de GR ».',
  '- numerosDeGR ne porte que les GR dont le numéro est connu : ne dis jamais que la liste est complète. S’il y en a plus de cinq, cites-en cinq au plus, sans compter les autres.',
  '- Une valeur à zéro ou une liste vide ne se mentionne pas. sansReseauDeclare ne se mentionne pas non plus.',
  '- Si reseauDuDepartementMontre est vrai, dis que Sentiers montre aussi le réseau publié par le Département, à part du décompte. S’il est faux, n’en dis rien.',
  '- Rien sur le relief, les paysages, la difficulté, la saison, la sécurité ou l’équipement : les faits n’en disent rien.',
  'Forme : deux ou trois phrases, au vouvoiement s’il en faut un, sans titre, sans liste, sans mise en forme. Ton sobre.',
].join('\n')

/** La consigne de la présentation d'un itinéraire (`faitsDItineraire`, textes de la nuit, #795). */
export const CONSIGNE_ITINERAIRE = [
  'Tu écris, en français, la courte présentation d’un itinéraire de randonnée balisé, à partir des faits fournis en JSON : d’où à où il va, sur quelle sorte de voies il passe, et quels autres itinéraires il suit ou croise.',
  ...REGLES,
  '- Une valeur à null ou une liste vide ne se mentionne pas : n’écris jamais qu’il ne croise ou ne suit aucun itinéraire.',
  '- Ne dis « GR » ou « GR de Pays » que si ref ou nom l’écrivent. Reprends les noms tels quels.',
  '- depart et arrivee sont ceux qu’OpenStreetMap donne au tracé ; s’ils sont identiques, il revient à son point de départ. tronconDe nomme les parcours plus longs dont il fait partie.',
  '- voiesPourcent donne des parts de la longueur : cite la ou les plus grandes. autresOuInconnues ne se mentionne pas. Ne parle ni de revêtement, ni de forêt, ni de circulation.',
  '- suitAussi : les deux itinéraires empruntent les mêmes chemins sur ce nombre de kilomètres. croise : ils se touchent. Ces listes ne sont pas complètes : écris « notamment », et cite trois noms au plus dans chacune.',
  '- Rien sur le relief, les paysages, la difficulté, la durée, la saison, la sécurité ou l’équipement : les faits n’en disent rien.',
  'Forme : deux ou trois phrases, au vouvoiement s’il en faut un, sans titre, sans liste, sans mise en forme. Ton sobre.',
].join('\n')

/** Le message envoyé : les faits, et rien d'autre. */
export function messageDesFaits(faits: unknown): string {
  return `Faits (JSON) :\n${JSON.stringify(faits, null, 1)}`
}

type Verdict =
  | { montrable: true; texte: string }
  | { montrable: false; inconnus: number[] }

/** Le texte peut-il être montré ? Seulement si chacun de ses nombres vient des faits. */
export function verdictDuTexte(texte: string, faits: unknown): Verdict {
  const propre = texte.trim()
  if (!propre) return { montrable: false, inconnus: [] }
  const inconnus = nombresInconnus(propre, faits)
  return inconnus.length === 0
    ? { montrable: true, texte: propre }
    : { montrable: false, inconnus }
}
