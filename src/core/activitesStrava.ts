/**
 * Le `activities.csv` d'un export de compte Strava, lu pour deux choses
 * (#910) : le nom que la personne a donné à chaque sortie, et son sport.
 *
 * Sans lui, les sorties d'une archive portent leur numéro de fichier
 * (`4557037315.gpx`), et le vélo entre avec la marche.
 *
 * Ce module ne lit pas la date : elle vient de la trace, qui la porte. Et
 * ce code n'a vu aucun export réel — seulement une archive reconstituée le
 * 26/12. D'où la prudence du tri par sport, plus bas.
 */

/**
 * Les en-têtes connus de la colonne du nom et de celle du fichier.
 *
 * Reconnus par leur libellé et non par leur rang : « la troisième colonne »
 * nommerait les sorties par leur type le jour où l'ordre change. Devant un
 * en-tête inconnu — une autre langue de compte —, rien n'est renommé.
 * Le libellé français est celui de l'archive reconstituée, à confirmer.
 */
const EN_TETES_DU_NOM = ['activity name', "nom de l'activité"]
const EN_TETES_DU_FICHIER = ['filename', 'nom du fichier']

/** Longueur au-delà de laquelle un nom est coupé : présentation seulement. */
const LONGUEUR_MAX_DU_NOM = 80

/**
 * Découpe un CSV en lignes de champs (RFC 4180) : champs entre guillemets,
 * guillemet doublé, virgule et retour à la ligne à l'intérieur d'un champ.
 * Un guillemet jamais refermé avale la fin du fichier dans un seul champ :
 * les lignes d'avant restent justes, celles d'après gardent leur numéro.
 */
function lignesDuCsv(texte: string): string[][] {
  const lignes: string[][] = []
  let ligne: string[] = []
  let champ = ''
  let entreGuillemets = false
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charAt(i)
    if (entreGuillemets) {
      if (c !== '"') champ += c
      else if (texte[i + 1] === '"') {
        champ += '"'
        i++
      } else entreGuillemets = false
    } else if (c === '"') entreGuillemets = true
    else if (c === ',') {
      ligne.push(champ)
      champ = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++
      ligne.push(champ)
      lignes.push(ligne)
      ligne = []
      champ = ''
    } else champ += c
  }
  if (champ !== '' || ligne.length > 0) {
    ligne.push(champ)
    lignes.push(ligne)
  }
  return lignes
}

/** Un nom d'activité rendu sûr à porter par un nom de fichier. */
function nomPropre(brut: string): string {
  const propre = brut
    .replace(/[\\/\p{Cc}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // Par caractère et non par unité UTF-16 : un émoji coupé en deux
  // s'affichait « � ».
  return Array.from(propre).slice(0, LONGUEUR_MAX_DU_NOM).join('').trim()
}

const EN_TETES_DU_TYPE = ['activity type', "type d'activité"]

/** Une colonne du CSV, rangée par le fichier de l'activité. */
function colonneParFichier(
  csv: string,
  enTetes: string[],
  propre: (brut: string) => string,
): Map<string, string> {
  const valeurs = new Map<string, string>()
  const lignes = lignesDuCsv(csv)
  const enTete = (lignes[0] ?? []).map((cellule) =>
    cellule.trim().toLowerCase().replaceAll('’', "'"),
  )
  const colonne = enTete.findIndex((c) => enTetes.includes(c))
  const colonneFichier = enTete.findIndex((c) => EN_TETES_DU_FICHIER.includes(c))
  for (const ligne of lignes.slice(1)) {
    const fichier = (ligne[colonneFichier] ?? '').trim().toLowerCase()
    const valeur = propre(ligne[colonne] ?? '')
    if (fichier !== '' && valeur !== '') valeurs.set(fichier, valeur)
  }
  return valeurs
}

/**
 * Le nom de chaque activité, rangé par le chemin de son fichier dans
 * l'archive, en minuscules. Vide si le tableau n'est pas celui qu'on connaît.
 */
export function nomsDesActivites(csv: string): Map<string, string> {
  return colonneParFichier(csv, EN_TETES_DU_NOM, nomPropre)
}

/** Le type d'activité que Strava a noté, tel quel, rangé par son fichier. */
export function sportsDesActivites(csv: string): Map<string, string> {
  return colonneParFichier(csv, EN_TETES_DU_TYPE, nomPropre)
}

/*
  Les sports qu'on **reconnaît** comme n'étant pas à pied (#910).

  Strava écrit le type dans la langue du compte, et aucun vrai export n'a
  été vu : la liste est donc faite de mots, cherchés entiers, en anglais et
  en français, plutôt que de libellés exacts. Tranché au jugement le 26/12 :

  - on n'écarte que la roue, l'eau et la glisse de station. Tout le reste —
    type inconnu, vide, langue non prévue — est gardé : une sortie de trop
    se supprime, une randonnée écartée à tort ne se voit pas ;
  - le ski de randonnée et les raquettes sont gardés : on y monte à pied,
    souvent par les mêmes chemins. Le ski de fond aussi, faute de savoir —
    y compris le pas de patineur, que « skate » écarterait ;
  - le fauteuil est gardé : c'est ainsi qu'on fait le sentier quand on ne le
    fait pas à pied. « Wheelchair » était écarté, « Fauteuil roulant » gardé
    (#963) : la même sortie, selon la langue du compte.
*/
const MOTS_D_UN_AUTRE_SPORT = [
  'ride', 'bike', 'biking', 'cycling', 'cyclisme', 'vélo', 'velo', 'vtt', 'gravel',
  'handcycle', 'velomobile', 'vélomobile', 'swim', 'swimming', 'natation', 'nage',
  'kayak', 'kayaking', 'canoe', 'canoeing', 'canoë', 'rowing', 'row',
  'aviron', 'rameur', 'sail', 'voile', 'surf', 'surfing', 'kitesurf',
  'kitesurfing', 'windsurf', 'windsurfing', 'paddling', 'paddle',
  'kiteboarding', 'paddleboarding', 'wakeboarding', 'cyclocross', 'bmx',
  'snowboard', 'snowboarding', 'skate', 'skateboard', 'skateboarding', 'roller',
  'rollerski', 'golf',
]
const SPORTS_ENTIERS = [
  'alpine ski', 'alpine skiing', 'ski alpin', 'downhill skiing', 'resort skiing', 'ski de descente',
  'inline skate', 'ice skate', 'patin à glace', 'planche à roulettes', 'ski à roulettes',
]

/**
 * Vrai si ce type d'activité est reconnu comme un autre sport que la marche.
 *
 * Les libellés collés de l'API (« EBikeRide ») sont décollés d'abord, au
 * cas où l'export les écrirait ainsi, et un « é » décomposé est recomposé :
 * `\p{L}` ne compte pas l'accent à part comme une lettre.
 */
export function sportAutreQuAPied(type: string): boolean {
  const propre = type
    .normalize('NFC')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    // « downhill_skiing » : Garmin écrit ses types avec des traits bas.
    .replaceAll('_', ' ')
    .trim()
    .toLowerCase()
  if (SPORTS_ENTIERS.includes(propre)) return true
  if (propre.startsWith('skate ski')) return false
  return propre
    .split(/[^\p{L}]+/u)
    .some((mot) => MOTS_D_UN_AUTRE_SPORT.includes(mot))
}

/**
 * Trie les entrées d'un export : le sport de celles à écarter, `null` pour
 * les autres, et combien sont écartées pour chaque sport reconnu.
 */
export function ecarterLesAutresSports(
  chemins: string[],
  sports: Map<string, string>,
  racine = '',
): { autresSports: (string | null)[]; ecartes: Map<string, number> } {
  const ecartes = new Map<string, number>()
  const autresSports = chemins.map((chemin) => {
    const relatif = chemin.toLowerCase()
    const sport = relatif.startsWith(racine)
      ? sports.get(relatif.slice(racine.length))
      : undefined
    if (sport === undefined || !sportAutreQuAPied(sport)) return null
    ecartes.set(sport, (ecartes.get(sport) ?? 0) + 1)
    return sport
  })
  return { autresSports, ecartes }
}

/** La phrase qui dit ce qui n'a pas été importé, ou `null` s'il n'y a rien. */
function phraseDesSportsEcartes(ecartes: Map<string, number>): string | null {
  const total = [...ecartes.values()].reduce((somme, n) => somme + n, 0)
  if (total === 0) return null
  const detail = [...ecartes].map(([sport, n]) => `${String(n)} × ${sport}`).join(', ')
  const debut =
    total === 1
      ? '1 activité d’un autre sport n’a pas été importée'
      : `${String(total)} activités d’un autre sport n’ont pas été importées`
  return `${debut} (${detail}). Sentiers compte ce qui est fait à pied.`
}

/** Le dernier segment d'un chemin, sans le `.gz` : le contenu est décompressé. */
function feuilleSansGz(chemin: string): string {
  const feuille = chemin.slice(chemin.lastIndexOf('/') + 1)
  return feuille.toLowerCase().endsWith('.gz') ? feuille.slice(0, -3) : feuille
}

/**
 * Le nom à donner à chaque entrée d'archive, dans l'ordre reçu : celui de
 * l'activité, ou à défaut le nom du fichier. Sans extension quand c'est un
 * nom de personne — le format se reconnaît au contenu (`store/lecture.ts`),
 * et « Sortie enregistrée » n'en porte pas non plus.
 * Les homonymes sont numérotés — « Randonnée le matin » revient souvent.
 * `racine` est le dossier de l'export dans l'archive : le tableau écrit ses
 * chemins depuis là.
 */
export function nommerLesEntrees(
  chemins: string[],
  noms: Map<string, string>,
  racine = '',
): string[] {
  const lues = chemins.map((chemin) => {
    const relatif = chemin.toLowerCase()
    const nom = relatif.startsWith(racine)
      ? noms.get(relatif.slice(racine.length))
      : undefined
    return { feuille: feuilleSansGz(chemin), nom }
  })
  // Chaque nom est d'abord réservé à un seul porteur : les fichiers gardés,
  // puis les activités. « Rando (2) » peut être un vrai nom, et `5.gpx` un
  // fichier présent dans deux dossiers (#948).
  const pris = new Set<string>()
  const rendus: (string | undefined)[] = []
  const reserver = (deFichier: boolean) => {
    lues.forEach(({ feuille, nom }, i) => {
      const voulu = nom ?? feuille
      if ((nom === undefined) !== deFichier || pris.has(voulu)) return
      pris.add(voulu)
      rendus[i] = voulu
    })
  }
  reserver(true)
  reserver(false)
  // Le dernier numéro essayé par nom : un export en répète des milliers.
  const suivant = new Map<string, number>()
  return lues.map(({ feuille, nom }, i) => {
    const rendu = rendus[i]
    if (rendu !== undefined) return rendu
    const voulu = nom ?? feuille
    // Avant l'extension : « sortie (2).gpx » reste une trace nommée
    // « sortie (2) », là où « sortie.gpx (2) » gardait son extension.
    const [, corps = voulu, extension = ''] = /^(.*?)(\.(?:gpx|fit|tcx))?$/i.exec(voulu) ?? []
    const numerote = (n: number) => `${corps} (${n})${extension}`
    let n = suivant.get(voulu) ?? 2
    while (pris.has(numerote(n))) n++
    const libre = numerote(n)
    suivant.set(voulu, n + 1)
    pris.add(libre)
    return libre
  })
}

/** Ce qu'un export Strava dit de ses traces : noms, tri par sport, avis. */
export interface LectureDeLExport {
  noms: string[]
  /** Le sport des activités à laisser de côté ; `null` pour celles à garder. */
  autresSports: (string | null)[]
  /** Le tableau a dit le sport : celui du fichier ne se relit pas. */
  sportDit: boolean[]
  avis: string | null
}

/**
 * Lit `activities.csv` pour les traces d'une archive. Sans CSV (`null`),
 * chaque trace garde son nom de fichier et toutes sont gardées.
 */
export function lireLExportStrava(
  csv: string | null,
  chemins: string[],
  racine = '',
): LectureDeLExport {
  if (csv === null) {
    return {
      noms: nommerLesEntrees(chemins, new Map(), ''),
      autresSports: chemins.map(() => null),
      sportDit: chemins.map(() => false),
      avis: null,
    }
  }
  const sports = sportsDesActivites(csv)
  const tri = ecarterLesAutresSports(chemins, sports, racine)
  return {
    noms: nommerLesEntrees(chemins, nomsDesActivites(csv), racine),
    autresSports: tri.autresSports,
    sportDit: chemins.map((c) => sports.has(c.toLowerCase().slice(racine.length))),
    avis: phraseDesSportsEcartes(tri.ecartes),
  }
}
