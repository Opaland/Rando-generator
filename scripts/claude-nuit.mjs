#!/usr/bin/env node
/*
  Les textes de la nuit (issue #794, décision de Cédric du 04/12 : le
  modèle Netatmo).

    node scripts/claude-nuit.mjs --dossier donnees/textes-claude --journal donnees/journal.json

  Pour chaque fonction du registre (`scripts/claude-nuit/registre.ts`) :
  les candidats dont le texte manque ou a vieilli (`aEcrire`) sont écrits
  par Claude, un appel chacun, tant que la dépense du jour (UTC) reste sous
  `PLAFOND_DOLLARS_JOUR` — 0,50 $. Le reste attend la nuit suivante.

  Un texte n'est publié que si chacun de ses nombres vient des faits
  (`verdictDuTexte`) ; l'application le revérifie encore à l'affichage,
  contre les faits qu'elle calcule (`texteAMontrer`). Son coût est compté
  même quand il est écarté.

  Lancé par `.github/workflows/textes-claude.yml`, sur `main` seulement, la
  clé du dépôt donnée à cette seule étape. Le dossier vient de la branche
  `donnees-claude` ; ce script ne pousse rien. Le journal des dépenses est
  rangé hors du dossier publié : le déploiement ne copie que les textes.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { coutEnDollars, messageDesFaits, parametresClaude, verdictDuTexte } from "../src/core/redactionClaude.ts";
import {
  aEcrire,
  ajouterDepense,
  depenseDuJour,
  entreeDeRefus,
  journalApresArret,
  lireJournal,
  nomDeFonctionValide,
  peutDepenser,
} from "../src/core/textesDeNuit.ts";
import { REGISTRE } from "./claude-nuit/registre.ts";

const argument = (nom) => {
  const i = process.argv.indexOf(nom);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const dossier = argument("--dossier");
const cheminJournal = argument("--journal");
if (!dossier || !cheminJournal) {
  console.error("usage : node scripts/claude-nuit.mjs --dossier <dossier> --journal <fichier>");
  process.exit(2);
}
mkdirSync(dossier, { recursive: true });

/** Un fichier de textes illisible : tout est à réécrire, dans la limite du budget. */
const lireTextes = (chemin) => {
  if (!existsSync(chemin)) return {};
  try {
    const lus = JSON.parse(readFileSync(chemin, "utf8"));
    return lus && typeof lus === "object" && !Array.isArray(lus) ? lus : {};
  } catch {
    return {};
  }
};
const ecrireJson = (chemin, valeur) => writeFileSync(chemin, `${JSON.stringify(valeur, null, 1)}\n`);

// Absent : zéro dépensé. Illisible : plafond atteint (`lireJournal`).
let journal = lireJournal(existsSync(cheminJournal) ? readFileSync(cheminJournal, "utf8") : null);
const jour = () => new Date().toISOString().slice(0, 10);

if (REGISTRE.length === 0) {
  console.log("Aucune fonction de texte déclarée : rien à écrire.");
  process.exit(0);
}
if (!process.env.ANTHROPIC_API_KEY?.trim()) {
  console.error("Clé ANTHROPIC_API_KEY absente ou vide : rien n'a été écrit.");
  process.exit(1);
}
const client = new Anthropic({ maxRetries: 1 });

let appels = 0;
let ecartes = 0;
let arret = "";
fonctions: for (const fonction of REGISTRE) {
  if (!nomDeFonctionValide(fonction.nom)) {
    console.error(`Nom de fonction refusé : ${JSON.stringify(fonction.nom)}`);
    process.exitCode = 1;
    continue;
  }
  const chemin = join(dossier, `${fonction.nom}.json`);
  const existants = lireTextes(chemin);
  const candidats = await fonction.candidats();
  // Une liste vide alors que des textes existent ressemble plus à une
  // source tombée qu'à un réseau disparu : on garde tout, sans appel.
  if (candidats.length === 0 && Object.keys(existants).length > 0) {
    console.warn(`${fonction.nom} : aucun candidat, les ${Object.keys(existants).length} textes publiés sont gardés.`);
    continue;
  }
  // Seuls les objets encore candidats restent publiés : un itinéraire
  // disparu emporte son texte, sans appel.
  const publies = Object.fromEntries(
    candidats.filter((c) => Object.hasOwn(existants, c.cle)).map((c) => [c.cle, existants[c.cle]]),
  );
  for (const c of aEcrire(candidats, existants, fonction.version)) {
    if (!peutDepenser(depenseDuJour(journal, jour()))) {
      arret = "plafond du jour atteint";
      // Une dépense inconnue (journal illisible, coût sans tarif) bloque ce
      // jour-là seulement : le journal est daté, le lendemain repart, et le
      // passage est rouge pour qu'on le voie (revue du 07/12).
      if (depenseDuJour(journal, jour()) === null) {
        journal = journalApresArret(journal, jour());
        ecrireJson(cheminJournal, journal);
        arret = "dépense du jour inconnue (journal illisible ou coût sans tarif)";
        process.exitCode = 1;
      }
      ecrireJson(chemin, publies);
      break fonctions;
    }
    let r;
    try {
      r = await client.beta.messages.create({
        ...parametresClaude(),
        system: fonction.consigne,
        messages: [{ role: "user", content: messageDesFaits(c.faits) }],
      });
    } catch (e) {
      // Une API injoignable ou surchargée : on s'arrête, la nuit suivante
      // reprend. Une requête refusée (4xx hors 429) se répéterait chaque
      // nuit : le passage est rouge, comme dans `claude-reel.mjs` (#719).
      const statut = e instanceof Anthropic.APIError ? e.status : undefined;
      const passager = e instanceof Anthropic.APIConnectionError || statut === 429 || (typeof statut === "number" && statut >= 500);
      if (!passager) process.exitCode = 1;
      arret = `appel en échec${statut ? ` (${statut})` : ""} : ${e instanceof Error ? e.message : String(e)}`;
      ecrireJson(chemin, publies);
      break fonctions;
    }
    appels++;
    const cout = coutEnDollars(r.model, r.usage);
    journal = ajouterDepense(journal, jour(), cout);
    ecrireJson(cheminJournal, journal);
    const texte = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const verdict = r.stop_reason === "end_turn" ? verdictDuTexte(texte, c.faits) : { montrable: false };
    if (verdict.montrable) {
      publies[c.cle] = {
        ...c,
        texte: verdict.texte,
        modele: r.model,
        cout,
        date: new Date().toISOString(),
        version: fonction.version,
      };
    } else {
      // L'ancien texte, s'il y en avait un, ne correspond plus : il part. Le
      // refus est mémorisé, sinon le même objet serait repayé chaque nuit.
      publies[c.cle] = entreeDeRefus(c, {
        modele: r.model,
        cout,
        date: new Date().toISOString(),
        version: fonction.version,
      });
      ecartes++;
    }
    ecrireJson(chemin, publies);
  }
  ecrireJson(chemin, publies);
}

const depense = depenseDuJour(journal, jour());
console.log(
  `${appels} appel(s), ${ecartes} texte(s) écarté(s), dépense du jour : ` +
    `${depense === null ? "inconnue" : `${depense.toFixed(4)} $`}${arret ? ` — arrêt : ${arret}` : ""}.`,
);
