/**
 * Le `activities.csv` d'un export de compte Strava, lu pour une seule chose :
 * le nom que la personne a donné à chaque sortie (#910).
 *
 * Sans lui, les sorties d'une archive portent leur numéro de fichier
 * (`4557037315.gpx`), et il faut les reconnaître à ce numéro.
 *
 * Ce module ne lit ni le sport ni la date. La date vient de la trace, qui la
 * porte ; le sport demanderait de savoir comment Strava l'écrit dans chaque
 * langue de compte, et ce code n'a vu aucun export réel — seulement une
 * archive reconstituée le 26/12.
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

/**
 * Le nom de chaque activité, rangé par le chemin de son fichier dans
 * l'archive, en minuscules. Vide si le tableau n'est pas celui qu'on connaît.
 */
export function nomsDesActivites(csv: string): Map<string, string> {
  const noms = new Map<string, string>()
  const lignes = lignesDuCsv(csv)
  // L'apostrophe typographique vaut la droite : on ne sait pas laquelle
  // Strava écrit.
  const enTete = (lignes[0] ?? []).map((cellule) =>
    cellule.trim().toLowerCase().replaceAll('’', "'"),
  )
  const colonneNom = enTete.findIndex((c) => EN_TETES_DU_NOM.includes(c))
  const colonneFichier = enTete.findIndex((c) => EN_TETES_DU_FICHIER.includes(c))
  // Colonne introuvable : `ligne[-1]` n'existe pas, donc rien n'est nommé.
  for (const ligne of lignes.slice(1)) {
    const fichier = (ligne[colonneFichier] ?? '').trim().toLowerCase()
    const nom = nomPropre(ligne[colonneNom] ?? '')
    if (fichier !== '' && nom !== '') noms.set(fichier, nom)
  }
  return noms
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
  const dejaVus = new Map<string, number>()
  return chemins.map((chemin) => {
    const feuille = feuilleSansGz(chemin)
    const relatif = chemin.toLowerCase()
    const nom = relatif.startsWith(racine)
      ? noms.get(relatif.slice(racine.length))
      : undefined
    if (nom === undefined) return feuille
    const fois = (dejaVus.get(nom) ?? 0) + 1
    dejaVus.set(nom, fois)
    return fois > 1 ? `${nom} (${fois})` : nom
  })
}
