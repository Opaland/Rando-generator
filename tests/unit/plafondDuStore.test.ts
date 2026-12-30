import { describe, it, expect } from 'vitest'

/**
 * Le plafond du store (issues #155 et #298).
 *
 * ## Pourquoi un test et pas une résolution
 *
 * `appStore.ts` a été mesuré quatre fois : 1 566 lignes quand #155 a été
 * écrite, 2 252 avant les extractions, 1 920 après deux tranches, **1 988**
 * le lendemain matin. Deux tranches sorties, et le fichier avait déjà
 * repris 68 lignes en une nuit.
 *
 * Le constat de la revue globale du 25/08 : **l'extraction ne va pas plus
 * vite que l'ajout.** Une troisième tranche seule ne changerait rien à la
 * pente — elle déplacerait le point de départ, pas la direction.
 *
 * Ce dépôt sait quoi faire d'un chiffre qui dérive, et il l'a déjà fait
 * cinq fois : `terrainCouleurs`, `poiCouleurs`, `balisesDeReseau`,
 * `etatDeclare`, `jetonsDeFocus`. Une dette qu'on mesure une fois par cycle
 * regrossit entre deux mesures ; une dette qu'un test refuse ne regrossit
 * pas.
 *
 * ## Comment les plafonds sont posés
 *
 * **Sous la valeur courante, jamais dessus.** Un plafond posé à la valeur du
 * jour valide l'état du jour et n'empêche rien ; c'était le piège nommé dans
 * #298. Chacun laisse de quoi écrire un commentaire ou une garde — quelques
 * dizaines de lignes — et pas de quoi loger une fonctionnalité.
 *
 * Quand un plafond casse, il y a **deux réponses honnêtes** : sortir une
 * tranche, ou déplacer le plafond *en expliquant pourquoi la ligne a sa
 * place ici*. La seconde est légitime. Ce qui ne l'est pas, c'est de la
 * déplacer sans le dire — et c'est précisément ce qu'un nombre écrit dans un
 * test rend impossible.
 */

const fichiers = import.meta.glob<string>(
  '../../src/store/*.ts',
  { query: '?raw', import: 'default', eager: true },
)

/**
 * Les plafonds, en lignes. Chacun est **au-dessus** de la valeur mesurée le
 * 25/08 et **au-dessous** de ce qu'elle serait après une nuit d'ajouts.
 *
 * `appStore.ts` reste le plus gros de loin : c'est ce qu'il reste à
 * découper, et le plafond dit à quelle vitesse on accepte que ça traîne.
 *
 * **Il a baissé le 25/08**, de 1 750 à 1 450, quand la zone est sortie en
 * quatrième tranche : 1 736 lignes avant, 1 400 après. Un plafond qu'on ne
 * redescend pas après un découpage ne garde plus rien — il autorise à
 * reprendre exactement ce qu'on vient de rendre.
 */
const PLAFONDS: Record<string, number> = {
  /*
    Descendu de 1 170 à 1 130 le 07/09, quand `noterSortieReseau` est sorti
    dans `trancheSortiesReseau.ts` (#445) : 1 106 lignes après. La marge
    était tombée à 13 avant ce découpage — la deuxième fois en deux semaines,
    après `trancheZone.ts` en #454, que « ça finira par casser » se
    vérifiait. Un plafond qu'on ne redescend pas après un découpage autorise
    à reprendre exactement ce qu'on vient de rendre.

    Redescendu de 1 130 à 1 105 le 30/09 (revue technique), quand les
    objectifs épinglés sont sortis dans `trancheObjectifs.ts` : 1 115 lignes
    avant (marge tombée à 15, la troisième fois que « ça finira par casser »
    se vérifiait), 1 082 après.

    Ce qui reste au-delà de 1 082 est la composition elle-même : `init()`
    ouvre la base et fusionne huit réglages persistés, et une dizaine de
    fabriques de tranches (`trancheZone`, `trancheRecherche`,
    `trancheAffichage`, `trancheObjectifs`…) sont instanciées et câblées
    ici, nulle part ailleurs. Ni l'un ni l'autre ne se réduit à une tranche
    de plus sans déplacer le problème plutôt que le résoudre — c'est la
    seconde réponse honnête que ce fichier nomme, appliquée cette fois au
    fichier qui reste après la seconde extraction.

    Relevé à 1 110 le 23/12 (#751) : `init()` dit désormais quand le
    démarrage est fini (`demarrageFini`), depuis ses deux sorties. C'est la
    composition elle-même, elle ne peut pas vivre ailleurs.
  */
  // +1 le 27/12 (#774) : `zoneDemandee`, l'état que la carte lit.
  // +2 le 28/12 (#1004) : l'import et le branchement de `restaurerEtDire`.
  // +7 le 29/12 (#1089) : la reprise d'un réglage de plus, `annonceCalculLue`.
  // +1 le 29/12 (#1012) : le rattrapage du démarrage prévient la sortie rangée.
  // Redescendu de 1 121 à 1 095 le 29/12 (#963) : la lecture de la base au
  // démarrage est sortie dans `baseEtMemoire.ts`. 1 073 lignes après.
  'appStore.ts': 1_095,
  // 170 lignes, un tiers en commentaire : la base et la mémoire remises
  // d'accord, au démarrage et après un refus d'écriture (#963, #989). La
  // place d'une garde, pas d'une tranche.
  'baseEtMemoire.ts': 185,
  /*
    Descendu de 540 à 530 le 01/09, quand la recherche de lieu est sortie
    (#454) : 510 lignes après. Un plafond qu'on ne redescend pas après un
    découpage autorise à reprendre exactement ce qu'on vient de rendre.

    Redescendu à 495 le 16/09 : l'accès aux sources open data embarquées
    (boucles de Lyon, puis GR Nord) est sorti dans `sourcesLocales.ts`,
    plutôt que de relever ce plafond pour une seconde source qui n'est pas
    de la logique de zone elle-même — la même réponse honnête qu'en #454.

    Redescendu de 495 à 480 le 14/10 (sprint 8) : la composition du message
    de repli sur cache (#404, troisième chemin) est sortie dans
    `messageDeRepliSurCache` (`core/messageDeZone.ts`), qui porte déjà la
    même responsabilité pour les deux autres chemins. 473 lignes après.

    Relevé de 480 à 485 le 02/12 (#700) : `loadZone` demande le réseau du
    Département au choix de la zone, l'abandonne si la zone ne s'affiche
    pas, et l'annulation y revient. Trois appels et un import, dans
    l'entonnoir du choix de zone, le seul endroit d'où tous les chemins y
    passent (§4) ; la règle elle-même vit dans `reseauDeFond.ts`. 484
    lignes.

    Relevé de 485 à 487 le 15/12 (#837) : une réponse de points d'intérêt
    arrivée après un changement de zone est jetée. La règle vit dans
    `poisDeZone.ts` ; ici, son import et l'appel qui la consulte.

    Relevé de 487 à 494 le 27/12 (#915) : l'extrait servi par le site passe
    avant Overpass. La règle vit dans `extraitServi.ts` ; ici, son import et
    l'appel, dans l'entonnoir que tous les chemins de zone traversent.
  */
  // +4 le 27/12 (#774) : `loadZone` pose la zone demandée, puis la rend.
  // +1 : la demande ne se rend pas sous les pieds d'un chargement plus récent.
  // +2 le 29/12 (#745) : le message d'une zone vide reçoit sa clé, deux fois.
  // +11 le 29/12 (#1111) : le réseau du Département attend la fin de l'extrait,
  // et l'extrait montre ses octets. La règle vit dans `extraitServi.ts`.
  'trancheZone.ts': 512,
  // L'extrait de zone servi par le site, et quand il l'emporte (#915).
  // +21 le 29/12 (#1111) : le corps se lit morceau par morceau, pour ne
  // renoncer qu'au silence du réseau.
  // +6 le 30/12 (#1111) : la taille annoncée se lit sur le premier morceau, le
  // seul endroit qui le voit passer. Sa forme vit dans `extraitDeZone.ts`.
  'extraitServi.ts': 122,
  /*
    Sorti de `trancheZone.ts` le 16/09 en écrivant le GR Nord : 85 lignes.
    Le plafond laissait la place d'une troisième source (Ain, Isère — #87)
    avant de forcer une nouvelle décision.

    Elle est venue le 18/10, et elle n'était pas une source d'itinéraires :
    le PDIPR de l'Isère est un réseau de fond. Le chargeur mémorisé est
    devenu générique ici (108 lignes), le PDIPR est parti dans
    `reseauDeFond.ts` plutôt que de relever ce plafond — il en avait porté
    le fichier à 142.
  */
  'sourcesLocales.ts': 110,
  // 64 lignes : le réseau de fond PDIPR et ses deux lecteurs (carte,
  // légende). La place d'un second département, pas d'une tranche.
  // Relevé de 80 à 110 le 02/12 (#700) : le réseau suit la zone
  // **demandée**, et `abandonnerLeReseauDe` dit quand il revient à la zone
  // affichée — une règle sur le même état, pas une tranche. 102 lignes,
  // dont la moitié du neuf en commentaire de décision (Cédric, 02/12).
  // +10 le 29/12 (#1111) : le fond passe derrière l'extrait de la zone.
  'reseauDeFond.ts': 120,
  // 39 lignes : ce qui désigne un itinéraire perso sans en faire partie
  // (#549). La place d'une quatrième référence, pas d'une tranche.
  'referencesPerso.ts': 55,
  // 48 lignes : la zone restaurée au démarrage, sortie d'`appStore.ts` pour
  // y appliquer les gardes des trois autres chemins (#550).
  'restaurationDeZone.ts': 60,
  // 41 lignes : l'état vide des points d'intérêt, que reposent tous les
  // chemins de changement de zone, et la règle qui dit si une réponse en vol
  // vaut encore (#837). La place d'un champ de plus, pas d'une tranche.
  'poisDeZone.ts': 55,
  // 29 lignes : l'appariement réseau puis persos, séparément, que la
  // progression et le bilan d'une sortie partagent (#839, §4ter). La place
  // d'une option, pas d'une tranche.
  'apparierReseauEtPersos.ts': 45,
  // 85 lignes, dont un tiers en commentaire : ce que les traces ont parcouru
  // du réseau du Département (#909), compté sur la marche de la progression.
  // Hors de `reseauDeFond.ts`, qui touchait son plafond, et hors
  // d'`appStore.ts` (#155). La place d'une garde, pas d'une tranche.
  'comptageDuFond.ts': 100,
  // Un `.gz` déposé seul (#976), hors de `lecture.ts` qui touche le sien.
  'gzipSeul.ts': 45,
  // Le verrou d'écran d'une sortie (#913) : la règle, puis son branchement.
  'ecranAllume.ts': 130,
  'ecranTenu.ts': 45,
  // 112 lignes, dont la moitié en commentaire de champ : les filtres de
  // « Trouver une sortie », sortis des `useState` de la liste pour survivre
  // à un changement d'onglet (#761). La place d'un filtre, pas d'une tranche.
  // 245 le 29/12 (#760) : la lecture de la phrase et des paliers y est venue
  // d'ItineraryList.tsx, quand le panneau est devenu une section à part.
  'filtresDeSortie.ts': 260,
  /*
    Le journal des sorties réseau (issue #178), sorti d'`appStore.ts` le
    07/09 (#445) : 113 lignes, la seule action qui était encore écrite en
    ligne plutôt que déléguée. Le plafond laisse la place d'un commentaire
    ou d'une garde de plus, pas d'une fonctionnalité.
  */
  'trancheSortiesReseau.ts': 130,
  // 122 lignes dont 70 de commentaire : la recherche de commune, ses quatre
  // champs et son compteur de course. Sortie de trancheZone parce qu'elle
  // n'est pas de la logique de zone, et parce que le plafond de celle-ci
  // refusait le correctif de #454 — c'est la première des deux réponses
  // honnêtes que ce fichier nomme.
  'rechercheDeLieu.ts': 140,
  // Relevé de 260 à 270 le 18/10 : la restauration dépose sur l'état
  // d'après ses écritures, et non plus sur celui d'avant (242 → 266). La
  // règle elle-même, `ajouterLesNeufs`, est sortie dans `core/backup.ts` ;
  // ce qui reste ici est son appel sur les trois listes, et son pourquoi.
  // Relevé de 270 à 290 le 29/12 (#989) : deux fichiers déposés d'affilée se
  // restaurent l'un après l'autre. L'ordre se tient là où l'action commence ;
  // le rattrapage de la base, lui, vit dans `baseEtMemoire.ts`.
  // +25 le 30/12 (#1150) : les objectifs, qui n'y étaient pas.
  'trancheSauvegarde.ts': 315,
  // Sorti de trancheSauvegarde le 20/10 (#559, point 5) : ce que la base a
  // reçu d'une restauration interrompue. Le correctif portait la tranche à
  // 301 lignes pour un plafond de 270. Relevé de 90 à 110 le même jour :
  // la revue a montré que les déclarations n'y étaient pas suivies une à
  // une (96 lignes après), et c'est le même mécanisme, pas un autre.
  // +5 le 29/12 (#963) : le compte rendu dit ce que la base a rattrapé.
  'ecrireLaRestauration.ts': 115,
  // Relevé de 230 à 275 le 29/12 (#887, #963) : l'exemple s'arrête sans
  // emporter ce que la personne vient d'ajouter, ni ce que la base n'a pas su
  // écrire. C'est l'entrée et la sortie de l'exemple, pas un autre sujet.
  'trancheDemonstration.ts': 275,
  'reseauxVisibles.ts': 100,
  'trancheAffichage.ts': 130,
  'reglagesPersistants.ts': 130,
  'sauvegardeDeposee.ts': 75,
  // Relevé de 480 à 515 le 29/12 : un itinéraire importé reste à l'écran
  // quand la place manque (#963) ; un fichier d'un autre sport rejoint les
  // doublons, et plusieurs s'ajoutent d'un geste avec un seul recalcul (#910).
  // Relevé à 525 le 30/12 : les fichiers sans position d'une archive tiennent
  // en un avis ; leur phrase vit dans `core/coordonnees.ts`.
  // Relevé à 540 le 30/12 (#963) : revoir les activités écartées repasse par
  // le même import ; le tri lui-même vit dans `archives.ts`.
  'trancheImport.ts': 540,
  // Neuf le 29/12 (#803) : le bilan d'une période, à côté de la progression.
  'bilanDePeriode.ts': 125,
  'baseProtegee.ts': 45,
  // Relevé de 340 à 360 le 29/12 (#1012) : les traces que le disque a refusées se
  // retiennent ici, entre deux tâches de la file ; ce qu'on en dit vit à côté.
  'enregistrementSlice.ts': 360,
  // Sorties de la tranche ci-dessus le 27/12 (#1000), qui touchait son plafond.
  'fileDEcriture.ts': 65,
  'sortieInterrompue.ts': 110,
  'tamponDeSortie.ts': 160,
  // +15 le 30/12 (#1151) : un tracé que l'appareil refuse se dit.
  'trancheTrace.ts': 375,
  'trancheFiche.ts': 260,
  // 224 le 28/12 : un gzip se reconnaît avant le test ZIP (#985).
  // Relevé de 224 à 230 le 29/12 (#1038) : l'analyse part d'un contenu déjà lu,
  // pour ne plus lire trois fois le même fichier.
  // Relevé à 240 le même jour (#910) : les fichiers dont le tableau de Strava a
  // déjà dit le sport.
  // Redescendu à 150 le 30/12 : l'ouverture des archives en est sortie, avec
  // les ZIP que l'export Garmin range dans le sien.
  'lecture.ts': 150,
  // +25 le 30/12 (#963, #985) : ne rendre que les écartées, et l'avancement
  // des `.gz` déposés ensemble.
  'archives.ts': 215,
  'veilleGeo.ts': 130,
  // La clé d'API Anthropic de chacun (#673) : 74 lignes le 11/11, dont la
  // moitié dit où elle est gardée et pourquoi. Une clé, deux gestes.
  'cleClaude.ts': 90,
  // Ouvert ou non, et à quelle section (#768).
  // 47 : le guide rouvert et l'ancre de `pourquoi.html` (#767).
  'aPropos.ts': 55,
  // Le relevé des villages de la fiche ouverte (#1135) : 38 lignes.
  'villages.ts': 50,
  // 41 lignes dont 28 de commentaire : c'est une règle de quatre lignes et
  // le récit de ses trois copies fausses (#437). Le plafond laisse la place
  // d'une deuxième garde du même genre, pas d'une tranche.
  'oubliDeZone.ts': 60,
  // 70 lignes dont 51 de commentaire : l'épilogue des deux imports, sorti
  // du fichier parce que l'y laisser le portait de 477 à 500 pour un
  // plafond de 480 (#442). Mesuré, pas supposé — la prédiction inverse
  // avait déjà été fausse en #437.
  'epilogueDImport.ts': 80,
  // 47 lignes dont 23 de commentaire : le distributeur de numéros perso et
  // l'attente du démarrage (#543), sortis d'`appStore.ts` pour la même
  // raison que les deux du dessus. De quoi une seconde règle, pas plus.
  'identifiantsPerso.ts': 60,
  /*
    Relevé de 110 à 120 le 14/10 (sprint 8, analyse du 08/10) : la marge
    était tombée à 2 lignes sans qu'aucun sous-bloc ne s'en détache. Le
    fichier est un seul mécanisme — construire le worker, l'abandonner pour
    de bon après un échec, retomber en synchrone — et la moitié de ses
    lignes sont le commentaire qui explique pourquoi `workerImpossible` ne
    retente jamais (#471, lui-même corrigé une fois pour une énumération
    présentée comme exhaustive qui ne l'était pas, §4bis). Le couper
    séparerait soit le mécanisme de sa justification, soit une moitié de
    worker sans l'autre : aucune des deux n'est un sous-bloc qui a sa place
    ailleurs. C'est la seconde réponse honnête du §2, appliquée ici parce
    que la première ne s'applique pas.
  */
  'matchingClient.ts': 120,
  /*
    Sorti d'`appStore.ts` le 30/09 (revue technique) : objectifs épinglés,
    bascule et calcul du reste à marcher. 90 lignes, dont la moitié de
    commentaire — le plafond laisse la place d'une garde de plus, pas d'une
    fonctionnalité.
  */
  'trancheObjectifs.ts': 110,
}

describe('le store ne regrossit pas en silence', () => {
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const nom = chemin.split('/').pop() ?? chemin
    const plafond = PLAFONDS[nom]

    /*
      Un fichier ajouté à `src/store/` sans plafond passerait inaperçu, et le
      prochain millier de lignes s'y installerait tranquillement. C'est
      exactement le mode d'échec du §4 : une règle qu'on oublie d'étendre au
      cas suivant.
    */
    it(`${nom} a un plafond`, () => {
      expect(
        plafond,
        `${nom} est dans src/store/ sans plafond : ajoutez-en un dans PLAFONDS, au-dessus de sa taille actuelle et au-dessous de ce qu'on accepterait`,
      ).toBeDefined()
    })

    if (plafond === undefined) continue

    it(`${nom} tient sous ${String(plafond)} lignes`, () => {
      const lignes = contenu.split('\n').length
      expect(
        lignes,
        `${nom} fait ${String(lignes)} lignes pour un plafond de ${String(plafond)}. ` +
          `Deux réponses honnêtes : en sortir une tranche, ou relever le plafond ` +
          `en disant pourquoi ces lignes ont leur place ici. Pas de troisième.`,
      ).toBeLessThanOrEqual(plafond)
    })
  }
})
