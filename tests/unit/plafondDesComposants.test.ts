import { describe, it, expect } from 'vitest'

/**
 * Le plafond des composants (revue technique du 30/09).
 *
 * `ItineraryList.tsx` (950 lignes) et `ItineraryDetail.tsx` (945 lignes)
 * sont les deuxième et troisième plus gros fichiers du dépôt, juste derrière
 * `appStore.ts` — qui, lui, a un plafond testé depuis #155
 * (`plafondDuStore.test.ts`) précisément parce qu'un fichier qu'on ne mesure
 * qu'une fois par cycle regrossit tranquillement entre deux mesures. Aucun
 * garde-fou ne surveillait ces deux-là.
 *
 * Même mécanisme que `plafondDuStore.test.ts`, étendu à `src/components/` :
 * chaque fichier du dossier doit déclarer un plafond, posé au-dessus de sa
 * taille mesurée et laissant quelques dizaines de lignes — assez pour un
 * commentaire ou une garde, pas assez pour y loger une fonctionnalité
 * entière sans que personne ne le remarque.
 *
 * `src/components/map/` n'est pas couvert : ce sont des modules de rendu de
 * carte, pas des composants React, et ils n'ont pas la même forme.
 */

const fichiers = import.meta.glob<string>(
  '../../src/components/*.tsx',
  { query: '?raw', import: 'default', eager: true },
)

/** Les plafonds, en lignes — voir plafondDuStore.test.ts pour la méthode. */
const PLAFONDS: Record<string, number> = {
  // Panneau « Trouver une sortie » sorti dans DiscoveryFiltersPanel.tsx
  // (dette du 17/10, le plafond approchait 970 avec 5 lignes de marge).
  // 27/12 : les faits d'une ligne (durée, eau, effort) sortis dans
  // FaitsDeLaLigne.tsx avec la ligne du réseau de sentiers (#911) : 572
  // après. Redescendu de 625, comme About.tsx après son découpage.
  // 545 le même jour : la ligne et le parcours groupé (#912) dans leurs
  // composants. Redescendu de 590, puis de 565 le 29/12 : le panneau est une
  // section à part, avec ses gestes (#760).
  'ItineraryList.tsx': 392,
  'LigneDItineraire.tsx': 125,
  'ParcoursDansLaListe.tsx': 80,
  'FaitsDeLaLigne.tsx': 95,
  // Sorti d'ItineraryDetail.tsx le 27/12 (#911) : 33 lignes.
  'BoutonExporterGpx.tsx': 45,
  'DiscoveryFiltersPanel.tsx': 410,
  // Section « Points d'intérêt » sortie dans PoiSection.tsx (dette du
  // 17/10, même mouvement que DiscoveryFiltersPanel.tsx).
  // 26/12 : la section « Étapes » sortie avec le texte de la nuit (#796).
  // 27/12 : les actions sorties dans ActionsDeLaFiche.tsx (#735), plafond
  // redescendu de 700.
  // 641 : la présentation de l'itinéraire (#795), un import et une ligne.
  'ItineraryDetail.tsx': 645,
  'PresentationDItineraire.tsx': 35,
  'ActionsDeLaFiche.tsx': 105,
  // 165 → 180 le 30/12 : le ravitaillement (#1135), calculé dans son crochet,
  // et l'avertissement de fermeture du GPX (#1128).
  'EtapesDeLItineraire.tsx': 180,
  'PoiSection.tsx': 215,
  // Les services des villages, à la demande (#285) : 190 lignes.
  'AuVillage.tsx': 215,
  // L'avis et ses trois voisins (#1098). Relevés du même geste, de quelques
  // lignes chacun : `Avis` demande un mot en gras et un signe, là où un
  // paragraphe ne demandait rien (AvisDInterruption, ZonePicker, Enregistreur,
  // QuestionsClaude, RouteDrawer, Backup, InstallButton, LocateButton,
  // DemoBanner, FinDeDemonstration). OfflineBanner porte en plus son « Détail ».
  'Avis.tsx': 80,
  // Les fermetures d'OpenStreetMap, à part de la fiche (#1102) : 92 lignes.
  // 105 → 115 (#1128) : ce qu'on dit d'un tracé qu'on ne peut pas vérifier.
  'AvisDeFermeture.tsx': 120,
  'AvisDuMessage.tsx': 35,
  'EtatVide.tsx': 55,
  'IconeAvis.tsx': 70,
  'AvisDInterruption.tsx': 65,
  'AvisDisquePlein.tsx': 35,
  // Redescendu de 580 le 29/12 : les fichiers mis de côté sont sortis (#910).
  'TrackManager.tsx': 530,
  'FichiersDeCote.tsx': 70,
  'ElevationChart.tsx': 495,
  // 407 le 09/12 : les commandes du choix de zone se désactivent pendant un
  // chargement et perdaient le focus (#752). La garde se pose une fois, en
  // capture sur la section, pour toutes (§4) : sept lignes, pas un
  // sous-composant.
  // 418 le 23/12 : la région live qui dit la fin d'un chargement (#753) doit
  // exister avant que la ligne de la zone arrive, donc à côté d'elle.
  // 419 le 27/12 (#915) : ce qu'on lit pendant qu'un extrait du site s'ouvre.
  'PositionACopier.tsx': 60,
  'PresentationDeZone.tsx': 25,
  'TexteDeLaNuit.tsx': 25,
  // 430 → 432 : la présentation de la zone (#797), un import et une ligne.
  // 432 → 436 le 29/12 (#989) : « Annuler » ignore le second temps d'un double
  // toucher. La règle vit dans `lib/doubleClic.ts` ; ici, son appel.
  'ZonePicker.tsx': 436,
  // « Données et licences » sortie dans DonneesEtLicences.tsx le 18/10 : le
  // PDIPR de l'Isère (#87) portait About.tsx à 342 lignes. Redescendu de 325
  // à 270 (253 après) : un plafond qu'on ne redescend pas après un découpage
  // autorise à reprendre ce qu'on vient de rendre. 271 le 31/10 : la liste de
  // ce qui sort doit nommer la sonde IGN et le rayon élargi (#642). 210 le
  // 11/11 (206 après) : « Ce qui sort » part dans CeQuiSort.tsx quand Claude
  // (#673) s'y ajoute.
  // 235 le 29/12 (#768) : amener une section sous l'en-tête, seize lignes qui
  // tiennent au dialogue. Le sommaire et la section ont leur composant.
  // 260 le 29/12 : ce que vaut un tronçon marqué fermé (#1102), onze lignes de
  // texte, et les chiffres du calcul importés plutôt que recopiés (#766).
  // 270 → 285 : le guide rouvrable et le lien « Pourquoi » (#767).
  'About.tsx': 285,
  'SectionDAPropos.tsx': 40,
  'SommaireAPropos.tsx': 35,
  'LienAide.tsx': 50,
  // Le numéro de version et ses trois points (release 1.0.0).
  'Version.tsx': 70,
  // La liste nominative des tiers, sortie d'About.tsx le 11/11 : 88 lignes.
  // Une entrée par tiers, et chacun coûte une dizaine de lignes.
  // 115 le 30/12 : le guide de sortie, un usage de Claude de plus à dire.
  'CeQuiSort.tsx': 115,
  // Le lien Suricate, à part de la fiche (#800) : 29 lignes le 27/12.
  'SignalerUnProbleme.tsx': 40,
  'BoutonObjectif.tsx': 45,
  // 43 le 26/12 : sorti d'Objectifs.tsx, qui passait son plafond avec lui (#801).
  // 62 le 30/12 : l'avertissement d'un tronçon fermé, à l'écran et dans le fichier (#1121).
  'EmporterLeReste.tsx': 75,
  'ConsigneDuTrace.tsx': 55,
  // 95 le 09/11 (91 après la sortie des PDIPR) : redescendu, comme About.tsx.
  'DonneesEtLicences.tsx': 95,
  // Les PDIPR départementaux, sortis de DonneesEtLicences.tsx le 09/11
  // quand le Rhône l'a porté à 134 lignes : 59 pour trois départements,
  // environ sept de plus par département. 70 le 10/11 avec le Puy-de-Dôme
  // (onze de plus, import sur plusieurs lignes compris) : 100 en laisse
  // passer trois ou quatre ; au-delà, c'est le signal d'en faire une liste de données
  // plutôt qu'une phrase écrite par département. Tranché au jugement (§2).
  'ReseauxDepartementaux.tsx': 100,
  'ActionDuBilan.tsx': 50,
  'AlerteDeSortie.tsx': 50,
  // 72 le 29/12 (#803) : la période dans la portée du pourcentage.
  'ChiffresDuBilan.tsx': 75,
  // 40 lignes : une annonce et son bouton (#1089).
  'AnnonceDuCalcul.tsx': 50,
  // 22 lignes : la région d'annonce de la zone, hors de la feuille (#989).
  'AnnonceDeZone.tsx': 35,
  'BilanDImport.tsx': 50,
  // +30 le 30/12 (#963) : revoir les activités écartées d'un export.
  'RetoursDImport.tsx': 90,
  // 28 lignes : le signal perdu, dit aussi sur la carte (#954).
  'SignalPerduSurLaCarte.tsx': 40,
  'VenirDeStrava.tsx': 55,
  'Dashboard.tsx': 295,
  // Neufs le 29/12 (#803) : le choix de la période, et le palmarès sorti du
  // tableau de bord, qui touchait son plafond.
  'PeriodeDuBilan.tsx': 90,
  'PalmaresDuBilan.tsx': 100,
  // 36 lignes : la ligne « Réseau du Département » du tableau de bord
  // (#909), sortie de Dashboard.tsx qui touchait son plafond. La place d'une
  // réserve par département (#857), pas d'un second bloc.
  'ReseauDuDepartement.tsx': 50,
  // 36 lignes : les deux entrées du réseau du Département dans la légende,
  // sorties de MapLegend.tsx qui touchait son plafond (#909).
  'LegendeDuFond.tsx': 50,
  'Enregistreur.tsx': 235,
  'EcranTenu.tsx': 30,
  // #541 : la source déclarée d'un import, visible dans la liste plutôt que
  // seulement dans la fiche détaillée — quatre lignes de JSX et un commentaire.
  'CustomItineraries.tsx': 200,
  // 205 → 230 le 30/12 (#1135) : les commerces des villages, et ce qu'on dit
  // de leur attente ou de leur échec.
  'BoutonEmporter.tsx': 240,
  'MapView.tsx': 175,
  'Settings.tsx': 175,
  // Claude, la clé de chacun (#673) : un formulaire et deux états. 75 lignes
  // le 11/11 ; 90 laisse la place d'une phrase d'aide, pas d'un second
  // usage — le récit de sortie et les questions auront leur composant.
  // 105 le 29/12 (#762) : devenu une section, qu'un renvoi déplie.
  // 115 le même jour (#768) : le lien « ? ».
  'ReglageClaude.tsx': 115,
  'LienReglageClaude.tsx': 25,
  // Neufs le 29/12, chacun sorti d'un composant qui touchait son plafond :
  // le tracé au clavier (#758), les réseaux masqués (#759), la continuité (#807).
  'AideClavierDuTrace.tsx': 40,
  'ViseurDuTrace.tsx': 50,
  'ReseauxMasques.tsx': 50,
  'SeulTenant.tsx': 30,
  // Le bilan de saison (#673) : 148 lignes le 11/11, puis 61 le 12/11 quand
  // la demande et ses gardes sont parties dans RedactionClaude.tsx.
  'BilanDeSaison.tsx': 75,
  // Demander un texte à Claude, commun au bilan et au récit (#673) : 131
  // lignes le 12/11, cinq états et les gardes qui ne doivent vivre qu'ici.
  'RedactionClaude.tsx': 150,
  // Le récit d'une sortie (#673) : 39 lignes, les faits et l'appel.
  'RecitDeSortie.tsx': 55,
  // Les questions sur ses sorties (#673) : 135 lignes le 12/11 — le champ,
  // la boucle d'outils déléguée à lib/claude.ts, cinq états — puis 162 après
  // la relecture adverse : la réponse caduque, et l'écran qui le dit.
  'QuestionsClaude.tsx': 185,
  'RouteDrawer.tsx': 180,
  // Relevé de 165 le 27/12 (#1007) : l'échec d'une sauvegarde se dit sous le
  // bouton qui l'a lancée, en six lignes qui n'ont de sens qu'ici.
  // Relevé de 172 le 27/12 (#1039) : les deux réponses passent par
  // ReponseAmenee, dont l'appel tient sur plus de lignes qu'un `<p>`.
  // 180 le 29/12 (#768) : le lien « ? ».
  'Backup.tsx': 185,
  'ReponseAmenee.tsx': 40,
  'Objectifs.tsx': 160,
  // 28/12 : le mode d'emploi iPhone/iPad, qui n'émet pas l'invite.
  'InstallButton.tsx': 175,
  'History.tsx': 150,
  'DeclarerParcouru.tsx': 135,
  'SortiesReseau.tsx': 135,
  'ItineraryCard.tsx': 130,
  // Relevé de 120 à 135 le 18/10 : le réseau de fond PDIPR (#87) est une
  // couche de plus sur la carte, et nommer ce qui est peint est exactement
  // le travail de ce composant — l'entrée a sa place ici, pas ailleurs.
  // Redescendu de 135 le 29/12 (102 après) : les réseaux sortis avec leurs
  // définitions au toucher (#763).
  'MapLegend.tsx': 120,
  'ReseauxDeLaLegende.tsx': 75,
  'ExplicationDesSignes.tsx': 45,
  'Definitions.tsx': 35,
  'OfflineBanner.tsx': 135,
  'NextOuting.tsx': 115,
  // 28/12 : le guide de sortie ; ses outils sont dans core/guideDeSortie.ts.
  'GuideDeSortie.tsx': 205,
  // 130 le 27/12 : neuf, la sortie qui fait le plus avancer un objectif (#802).
  'SortieQuiAvance.tsx': 130,
  // Relevé de 105 à 150 le 23/12 (#751) : le guide est devenu un dialogue —
  // rôle, nom, focus à la première apparition, Échap. Ce comportement est le
  // sien ; l'extraire pour un seul appelant ne ferait que le disperser.
  // 165 → 170 le 29/12 (#887) : le focus rendu quand le guide s'efface devant
  // l'exemple, sans le reprendre à la sortie.
  // 181 : rouvert avec des données, il tait l'exemple (#767).
  // 200 le 30/12 (#1159, #1160) : le corps qui défile au clavier, et le focus
  // rendu à la poignée quand la feuille cache le rappel du guide.
  'EmptyState.tsx': 200,
  // 33 lignes : l'onglet Progression sans zone, une phrase et un bouton (#764).
  'ProgressionSansZone.tsx': 45,
  'BarreOnglets.tsx': 155,
  'IconeOnglet.tsx': 70,
  // 28/12 : le bandeau annonce les nouveautés de la version servie ; la
  // surveillance elle-même est dans lib/miseAJour.ts.
  'UpdateBanner.tsx': 100,
  'BalisePeinte.tsx': 80,
  'BaliseReseau.tsx': 75,
  'ModeSwitch.tsx': 80,
  'ConfirmDeleteButton.tsx': 75,
  // +5 le 30/12 (#954) : une position d'avant la perte du signal se dit.
  'LocateButton.tsx': 75,
  'ProgressBalise.tsx': 60,
  'DemoBanner.tsx': 65,
  // L'avis de fin sorti de DemoBanner.tsx (#657) : ramené dans le champ au
  // téléphone, il portait DemoBanner au-delà de son plafond.
  'FinDeDemonstration.tsx': 50,
  'DemarrerRapide.tsx': 48,
  'PoigneeTexte.tsx': 40,
}

describe('les composants ne regrossissent pas en silence', () => {
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const nom = chemin.split('/').pop() ?? chemin
    const plafond = PLAFONDS[nom]

    /*
      Un composant ajouté sans plafond passerait inaperçu, et le prochain
      millier de lignes s'y installerait tranquillement — exactement le
      trou que #155 avait laissé entre deux mesures manuelles de
      `appStore.ts`. Même règle, même remède (CLAUDE.md §4).
    */
    it(`${nom} a un plafond`, () => {
      expect(
        plafond,
        `${nom} est dans src/components/ sans plafond : ajoutez-en un dans PLAFONDS, au-dessus de sa taille actuelle et au-dessous de ce qu'on accepterait`,
      ).toBeDefined()
    })

    if (plafond === undefined) continue

    it(`${nom} tient sous ${String(plafond)} lignes`, () => {
      const lignes = contenu.split('\n').length
      expect(
        lignes,
        `${nom} fait ${String(lignes)} lignes pour un plafond de ${String(plafond)}. ` +
          `Deux réponses honnêtes : en extraire un sous-composant, ou relever le ` +
          `plafond en disant pourquoi ces lignes ont leur place ici. Pas de troisième.`,
      ).toBeLessThanOrEqual(plafond)
    })
  }
})
