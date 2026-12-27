import { readdirSync } from "node:fs";
import { join } from "node:path";
import { lire, echouer, CSS } from "./_socle.mjs";

/*
  ===========================================================================
  Dix-neuvième famille : le filet gauche d'un avis ne s'écrit qu'au socle.
  ===========================================================================

  « Un filet à gauche et un fond » était recopié dix-neuf fois dans douze
  feuilles, avec trois épaisseurs et deux jaunes pour le même ton (#728,
  audit design du 02/12, constat D4). Le motif vit maintenant dans
  `src/index.css` (`.avis` et ses cinq tons).

  Ce contrôle refuse tout `border-left: Npx solid` écrit ailleurs — sauf les
  filets nommés ci-dessous, qui ne sont pas des avis. Une ligne de cette
  liste qui ne correspond plus à rien fait échouer aussi : une exemption
  morte est une porte laissée ouverte.

  Ce qu'il ne garde pas, et c'est dit : un avis refait avec `box-shadow` ou
  un pseudo-élément. Il garde la forme qui a été recopiée dix-neuf fois.
*/
const DOSSIER = "src/components";

/** « feuille | sélecteur » → pourquoi ce filet n'est pas un avis. */
const PAS_DES_AVIS = {
  "CustomItineraries.module.css | .rowSelected":
    "ligne de liste choisie : le filet dit « celle-ci », pas un ton",
  "Dashboard.module.css | .celebration":
    "bouclé : un filet de 3 px, à la couleur du balisage",
  "Dashboard.module.css | .declare":
    "citation en retrait, sans fond",
  "ItineraryCard.module.css | .card":
    "bord du panneau flottant, 5 px",
  "ItineraryDetail.module.css | .panel":
    "bord du panneau flottant, 5 px",
  "ItineraryDetail.module.css | .quality":
    "liste en retrait, sans fond",
  "RouteDrawer.module.css | .panel":
    "bord du panneau flottant, 5 px",
  "TrackManager.module.css | .outing":
    "sortie rattachée à une trace : un filet de 3 px",
  "TrackManager.module.css | .declarations":
    "liste en retrait, sans fond",
};

const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

const trouves = [];
for (const nom of readdirSync(DOSSIER).filter((n) => n.endsWith(".css")).sort()) {
  const css = sansCommentaires(lire(join(DOSSIER, nom)));
  for (const [, selecteurs, corps] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/border-left:\s*\d+px\s+solid/.test(corps)) continue;
    // Le dernier sélecteur du groupe nomme la règle.
    const dernier = selecteurs.split(",").at(-1).trim().split(/\s+/).at(-1);
    trouves.push(`${nom} | ${dernier}`);
  }
}

const socle = sansCommentaires(lire(CSS));
const auSocle = [...socle.matchAll(/([^{}]+)\{[^{}]*border-left:\s*\d+px\s+solid[^{}]*\}/g)].map(
  (m) => m[1].trim(),
);
if (auSocle.length !== 1 || auSocle[0] !== ".avis") {
  echouer(
    `${CSS} : le filet gauche devrait n'y être écrit qu'une fois, sur` +
      ` \`.avis\`. Lu : ${JSON.stringify(auSocle)}.`,
  );
}

const intrus = trouves.filter((cle) => !(cle in PAS_DES_AVIS));
if (intrus.length > 0) {
  echouer(
    `Filet gauche écrit hors du socle :\n` +
      intrus.map((i) => `  - ${i}`).join("\n") +
      `\n\n  → un avis se dessine avec \`.avis\` et un ton (${CSS}).` +
      ` Si ce filet n'est pas un avis, le nommer dans PAS_DES_AVIS` +
      ` (scripts/jumelles/19-filets.mjs), avec sa raison.`,
  );
}

const mortes = Object.keys(PAS_DES_AVIS).filter((cle) => !trouves.includes(cle));
if (mortes.length > 0) {
  echouer(
    `Exemptions de filet qui ne correspondent plus à rien :\n` +
      mortes.map((m) => `  - ${m}`).join("\n") +
      `\n\n  → les retirer de PAS_DES_AVIS (scripts/jumelles/19-filets.mjs).`,
  );
}

export const resume = `filet d'avis écrit une fois au socle, ${String(trouves.length)} filets nommés qui n'en sont pas`;
