#!/usr/bin/env node
/*
  Les appels de l'application à Claude, éprouvés contre la vraie API
  (issue #719).

    node scripts/claude-reel.mjs [--rapport rapport.md]

  Les tests de l'application (`tests/e2e/claude-bilan.spec.ts`) ne voient
  qu'une API simulée : si Anthropic renomme une bêta ou retire un paramètre,
  ils restent verts et chaque personne voit un échec avec **sa** clé. Ce
  contrôle fait un appel minuscule par usage de `src/lib/claude.ts` —
  rédiger, répondre avec un outil, puis le guide de sortie avec ses deux
  outils stricts réels — avec **les mêmes paramètres**, lus
  dans `parametresClaude()` et non recopiés (§4ter).

  Lancé par `.github/workflows/claude-reel.yml`, sur `main` seulement, la
  clé du dépôt donnée à cette seule étape. Il ne remplace pas l'essai réel
  au téléphone avec la clé d'une personne (§10).
*/
import { appendFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { OUTILS_DU_GUIDE } from "../src/core/guideDeSortie.ts";
import { CONSIGNE_GUIDE, coutEnDollars, parametresClaude } from "../src/core/redactionClaude.ts";
import { coutDuPassage, etatGlobal, masquerLaCle, verdictDe } from "./claude-reel/verdict.ts";

const i = process.argv.indexOf("--rapport");
const cheminRapport = i >= 0 ? process.argv[i + 1] : undefined;

/*
  Sans clé, le SDK lève une erreur ordinaire, que le tri prendrait pour une
  panne de réseau : le contrôle resterait « incomplet », vert et muet chaque
  lundi (relecture adverse de #719). Une clé absente est rouge.
*/
const sansCle = !process.env.ANTHROPIC_API_KEY?.trim();
const client = new Anthropic({ maxRetries: 1, apiKey: process.env.ANTHROPIC_API_KEY ?? "" });

/** Un outil minuscule, de la forme de ceux de `repondre` (strict, fermé). */
const OUTIL = {
  name: "compter_les_sorties",
  description: "Rend le nombre de sorties enregistrées.",
  input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
  strict: true,
};

const USAGES = [
  {
    nom: "rédiger (bilan, récit)",
    arretsAttendus: ["end_turn"],
    requete: {
      system: "Réponds en un seul mot.",
      messages: [{ role: "user", content: "Dis « prêt »." }],
    },
  },
  {
    nom: "répondre (questions, avec outils)",
    // `pause_turn` : le serveur rend la main en cours de tour, et
    // `repondre` reprend (`src/lib/claude.ts`) — la requête a été acceptée.
    arretsAttendus: ["tool_use", "end_turn", "pause_turn"],
    requete: {
      system: "Tu réponds aux questions sur les sorties en appelant les outils.",
      tools: [OUTIL],
      messages: [{ role: "user", content: "Combien ai-je de sorties ?" }],
    },
  },
  {
    // Les outils et la consigne de l'application eux-mêmes : c'est leur
    // schéma strict que l'API doit accepter.
    nom: "guider (sortie proposée, avec outils)",
    arretsAttendus: ["tool_use", "end_turn", "pause_turn"],
    requete: {
      system: CONSIGNE_GUIDE,
      tools: OUTILS_DU_GUIDE,
      messages: [{ role: "user", content: "Une boucle de 10 km." }],
    },
  },
];

const resultats = [];
const appels = [];
for (const usage of USAGES) {
  let appel;
  // Retenu dès la réponse : elle est facturée même si on ne sait pas la lire.
  let facture = {};
  if (sansCle) {
    appel = { defaut: "clé ANTHROPIC_API_KEY absente ou vide : rien n'a été éprouvé" };
  } else try {
    const r = await client.beta.messages.create({ ...parametresClaude(), ...usage.requete });
    facture = { modele: r.model, cout: coutEnDollars(r.model, r.usage) };
    appel = {
      ...facture,
      stopReason: r.stop_reason,
      texte: r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
      appelsDOutil: r.content.filter((b) => b.type === "tool_use").length,
    };
  } catch (e) {
    // Seul ce qui n'a pas atteint l'API est « injoignable ». Une réponse
    // que le code ne sait plus lire est un défaut, que l'application
    // rencontrerait aussi (relecture adverse de #719).
    const message = masquerLaCle(e instanceof Error ? e.message : String(e), process.env.ANTHROPIC_API_KEY);
    if (e instanceof Anthropic.APIConnectionError) appel = { erreur: message };
    else if (e instanceof Anthropic.APIError && typeof e.status === "number") appel = { statut: e.status };
    else appel = { ...facture, defaut: `erreur du contrôle : ${message}` };
  }
  const { etat, motif } = verdictDe({ ...appel, arretsAttendus: usage.arretsAttendus });
  appels.push(appel);
  resultats.push({ nom: usage.nom, etat, motif, modele: appel.modele ?? "—" });
  console.log(`${etat.padEnd(7)} ${usage.nom}${motif ? ` — ${motif}` : ""}`);
}

const etat = etatGlobal(resultats);
const rapport = [
  `## Appels de l'application à Claude, contre la vraie API (#719)`,
  "",
  `État : **${etat}**. Coût du contrôle : ${coutDuPassage(appels)}.`,
  "",
  "| Usage | État | Modèle | Motif |",
  "|---|---|---|---|",
  ...resultats.map((r) => `| ${r.nom} | ${r.etat} | ${r.modele} | ${r.motif || "—"} |`),
  "",
].join("\n");
if (cheminRapport) writeFileSync(cheminRapport, rapport);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `etat=${etat}\n`);
console.log(`État : ${etat}`);
process.exitCode = etat === "rouge" ? 1 : 0;
