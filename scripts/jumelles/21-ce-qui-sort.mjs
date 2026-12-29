import { echouer, lire } from "./_socle.mjs";

/*
  ===========================================================================
  Vingt et unième famille : « ce qui sort » dit la même chose deux fois (#766).
  ===========================================================================

  La liste des tiers vit dans « À propos » (`CeQuiSort.tsx`) et dans
  `public/pourquoi.html`, une page statique qui n'importe rien. Au 02/12 elles
  divergeaient déjà sur Claude : l'une promettait que les itinéraires importés
  ne partent pas, l'autre n'en disait rien.

  Les deux textes n'ont pas la même longueur, et c'est voulu : on ne compare
  pas des phrases, mais les tiers nommés et, pour chacun, les faits que les
  deux doivent dire. Un tiers neuf, dans l'une ou l'autre page, fait échouer
  tant qu'il n'a pas sa ligne ici.

  Ce que ça ne garde pas : que la phrase autour du mot soit juste.
*/
const A_PROPOS = "src/components/CeQuiSort.tsx";
const POURQUOI = "public/pourquoi.html";

/** Le tiers, tel qu'il ouvre son paragraphe → ce que les deux pages en disent. */
const TIERS = {
  Overpass: ["overpass-api.de", "kumi.systems", "référence", "12 km", "25 km", "forme de l’itinéraire", "importé"],
  "Géoplateforme IGN": ["tuiles", "corridor", "emportez", "départ"],
  OpenStreetMap: ["repli", "fond IGN"],
  altimétrie: ["cent points", "importé", "tracez"],
  "API Adresse": ["nom de commune", "rien d’autre"],
  Claude: ["clé d’API", "question", "totaux", "récit", "dénivelé", "créés ou importés", "bilan", "avant l’envoi", "position", "date précise", "nom de vos fichiers"],
  Suricate: ["formulaire", "n’y envoie rien"],
  "GitHub Pages": ["hébergeur"],
};

/** Le texte lu, sans balises ni commentaires, sur une ligne. */
const nu = (html) =>
  html
    .replace(/\{" "\}|\{' '\}/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

/** Chaque tiers nommé en gras, et son texte jusqu'au tiers suivant. */
function tiersDe(chemin, source) {
  const lus = {};
  for (const [, element] of source.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    // Un tiers est un nom propre en gras suivi, dans la même phrase, de ce
    // qu'il reçoit ; « OpenStreetMap » partage un élément avec l'IGN.
    const gras = [...element.matchAll(/<strong>([\s\S]*?)<\/strong>/g)];
    const debuts = gras.filter((m, i) => i === 0 || nu(m[1]).trim() === "OpenStreetMap");
    debuts.forEach((m, i) => {
      const nom = nu(m[1]).trim().replace(/ de l’IGN$/, "");
      if (!(nom in TIERS)) {
        echouer(
          `${chemin} nomme « ${nom} » dans ce qui sort, sans ligne dans` +
            ` scripts/jumelles/21-ce-qui-sort.mjs.\n  → l'y ajouter, avec ce` +
            ` que ${A_PROPOS} et ${POURQUOI} doivent en dire tous les deux (#766).`,
        );
      }
      lus[nom] = nu(element.slice(m.index, debuts[i + 1]?.index));
    });
  }
  return lus;
}

const page = lire(POURQUOI);
const section = page.slice(page.indexOf("<h2>Ce qui sort quand même"));
const pages = {
  [A_PROPOS]: tiersDe(A_PROPOS, lire(A_PROPOS)),
  [POURQUOI]: tiersDe(POURQUOI, section.slice(0, section.indexOf("</ul>"))),
};

const manques = Object.entries(pages).flatMap(([chemin, lus]) =>
  Object.entries(TIERS).flatMap(([nom, faits]) =>
    nom in lus
      ? faits.filter((f) => !lus[nom].includes(f)).map((f) => `  ${chemin}, ${nom} : ne dit pas « ${f} »`)
      : [`  ${chemin} : ne nomme pas ${nom}`],
  ),
);
if (manques.length > 0) {
  echouer(
    `« Ce qui sort » ne dit plus la même chose aux deux endroits :\n${manques.join("\n")}` +
      `\n\nLes deux pages font la même promesse : corriger celle qui manque (#766).`,
  );
}

export const resume = `ce qui sort : ${String(Object.keys(TIERS).length)} tiers, dits pareil dans « À propos » et pourquoi.html`;
