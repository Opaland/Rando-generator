import { lire, echouer, LISEZ_MOI } from "./_socle.mjs";

/*
  ===========================================================================
  Dix-huitième paire : les plafonds de Claude, dans le code et dans le
  README (#841).
  ===========================================================================

  Trois plafonds tiennent la dépense de Claude, et chacun est une constante :
  - `PLAFOND_HEURE` et `PLAFOND_JOUR` (src/core/plafondClaude.ts), les
    demandes de l'application avec la clé de chacun (#724) ;
  - `PLAFOND_CI` (scripts/budget/plafond.ts), les passages des flux qui
    reçoivent la clé du dépôt (#724) ;
  - `PLAFOND_DOLLARS_JOUR` (src/core/textesDeNuit.ts), les textes de la
    nuit (#794).

  Le README les recopie en toutes lettres, et ne peut pas les importer.
  Changer une constante laissait sa phrase fausse sans qu'aucune porte ne le
  dise (revue globale du 12/12). L'écran Réglages, lui, importe les
  constantes : il n'a pas besoin de garde.
*/
function constante(fichier, nom) {
  const trouve = new RegExp(`export const ${nom} = ([\\d.]+)`).exec(lire(fichier));
  if (!trouve) {
    echouer(
      `${fichier} : ${nom} introuvable sous la forme « export const ${nom} =` +
        ` <nombre> ». Le motif ne correspond plus, ce contrôle ne garde donc` +
        ` plus rien — le réparer plutôt que le retirer.`,
    );
  }
  return Number(trouve[1]);
}

const heure = constante("src/core/plafondClaude.ts", "PLAFOND_HEURE");
const jour = constante("src/core/plafondClaude.ts", "PLAFOND_JOUR");
const passages = constante("scripts/budget/plafond.ts", "PLAFOND_CI");
const dollars = constante("src/core/textesDeNuit.ts", "PLAFOND_DOLLARS_JOUR");
const enEuros = dollars.toFixed(2).replace(".", ",");

const readme = lire(LISEZ_MOI).replace(/\s+/g, " ");
const attendus = [
  [`${heure} demandes par heure et ${jour} par 24 heures`, "PLAFOND_HEURE et PLAFOND_JOUR"],
  [`${passages} passages par jour`, "PLAFOND_CI"],
  [`${enEuros} $ par jour`, "PLAFOND_DOLLARS_JOUR"],
];
for (const [phrase, nom] of attendus) {
  if (!readme.includes(phrase)) {
    echouer(
      `${LISEZ_MOI} ne porte pas : « ${phrase} ».\n  → ${nom} vaut pourtant` +
        ` cela dans le code : la phrase du README décrit un autre plafond` +
        ` que celui qui s'applique (§4ter, #841).`,
    );
  }
}

export const resume = `plafonds de Claude (${heure}/h, ${jour}/24 h, ${passages} passages, ${enEuros} $) retrouvés dans ${LISEZ_MOI}`;
