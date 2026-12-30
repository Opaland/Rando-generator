# Protocole de test — comment savoir sans mesurer en douce

> Décision de méthode, écrite avant d'en avoir besoin (issue #177).
> Elle engage les six sprints du cycle 2 (#180) et tout ce qui suivra.

## Le constat qui commande tout

Un A/B test classique suppose exactement ce que Sentiers refuse : assigner un
variant, mesurer une conversion, **remonter l'événement à un serveur**.

Il n'y a pas de compromis élégant à trouver ici. On ne peut pas faire d'A/B
testing au sens habituel sans trahir ce que le produit promet — et le proposer
serait une faute, pas un arbitrage.

Mais on peut obtenir la même chose — *savoir quelle version marche mieux* —
autrement.

### État vérifié du code

Vérifié le 30/12/2026 (version 1.13.2), et à revérifier avant toute décision qui
s'y appuie :

- aucune occurrence d'`analytics`, `telemetry`, `Sentry`, `Plausible`,
  `PostHog`, `gtag`, `Matomo`, `Mixpanel`, `Amplitude` ou `Hotjar` dans
  `src/`, `public/` ou `index.html` ;
- six dépendances de production : `idb`, `maplibre-gl`, `react`, `react-dom`,
  `zustand` et `@anthropic-ai/sdk`. La dernière n'écrit à Claude que si la
  personne a collé sa propre clé et demandé un texte. Aucune ne mesure l'usage.

Les requêtes sortantes sont celles qu'« À propos » énumère
(`src/components/CeQuiSort.tsx`, issue #168) : c'est cette liste qui fait foi,
pas une copie ici.

---

## La décision

### Voie A — test utilisateur modéré · **principal**

Cinq personnes par persona critique, en observation directe. Deux prototypes ;
chaque participant voit **une seule** version.

**Pour les premières séances (préparées le 30/12), c'est cinq personnes en
tout**, une par profil, et toutes sur l'application en service. Cinq personnes
réparties sur deux versions ne départageraient rien : la première série dit où
ça casse, pas laquelle des deux dispositions est la meilleure. La comparaison
d'E2 reste possible ensuite.

On mesure quatre choses :

| Mesure | Comment |
|---|---|
| Réussite de la tâche | Binaire, critère écrit avant la session |
| Temps jusqu'au premier « aha » | Chronomètre, du premier écran au premier chiffre compris |
| Point d'arrêt exact | Ce que la personne regardait, ce qu'elle cherchait |
| Verbalisation | Ses mots, pas notre reformulation |

Pas de significativité statistique — et c'est **assumé**, pas subi. Cinq
personnes ne prouvent rien ; elles montrent où ça casse, ce qu'aucun chiffre
agrégé ne ferait mieux à ce stade.

### Voie B — A/B local, sans rien envoyer · **appoint**

L'assignation se tire sur l'appareil, les compteurs restent en base locale, et
le partage est un **acte volontaire** : un bouton qui prépare un texte, et la
personne décide d'en faire quelque chose ou non.

Biais de sélection massif — ceux qui envoient ne ressemblent pas à ceux qui
n'envoient pas. Utile en complément d'une voie A, **jamais seul**, et jamais
comme argument principal d'une décision.

> Aucun code n'existe pour la voie B à ce jour, délibérément. Elle sera écrite
> quand une question précise la réclamera, pas « pour être prêt » — un canal
> qui existe finit par servir.

### Voie C — A/B serveur · **écartée**

Même auto-hébergée, elle contredit frontalement la promesse. À n'envisager que
le jour où le produit offrirait un mode explicitement séparé, désactivé par
défaut — et même là, elle abîmerait le discours plus qu'elle n'informerait la
décision.

---

## Le piège, écrit pour qu'on s'en souvienne

**Ne pas transformer l'A/B testing en cheval de Troie de la télémétrie.**

L'argument « il faut des données pour tester » est vrai. La réponse n'est pas
d'ouvrir un canal sortant par défaut.

Le jour où quelqu'un proposera un SDK d'analytique « juste pour l'A/B », ce
document répond : **non par défaut ; consentement explicite et séparé, ou
rien.**

La confidentialité *est* le produit. Un test qui l'entame teste la mauvaise
chose.

---

## Les cinq expériences

Aucune n'a encore eu lieu au 30/12/2026 ; Cédric les a placées au printemps
(#937). Les numéros de sprint d'origine sont retirés : ils sont passés. Les
écrans de départ d'E1 à E4 ont été ouverts ce jour-là sur la 1.13.2, au format
390 × 844 tactile, avec des données d'essai ; « À propos » (E5) a été relu dans
le code. Cela vérifie que la tâche peut être posée, **pas** que quelqu'un y
arrive (CLAUDE.md §10).

Chaque critère de réussite est **binaire et écrit ici, avant la session**.
Aucun seuil de succès n'est fixé d'avance : « B fait mieux que A » se constate,
ne se prédit pas.

### E1 — Sylvie · la démonstration au premier lancement (#172)

- **Hypothèse.** Voir un tableau de bord rempli avant d'avoir un fichier
  suffit à comprendre à quoi sert le produit.
- **Départ.** Première ouverture, guide affiché. Le lien ne s'envoie pas
  d'avance : son aperçu dit déjà ce que fait l'application.
- **Tâche.** « Dites-moi ce que fait cette application. » Rien de plus.
- **Réussite (binaire).** La personne énonce, sans aide, que l'application
  mesure la part d'itinéraires qu'elle a parcourue.
- **À noter.** Le guide porte cette phrase depuis #990 : dire si la personne la
  récite ou parle avec ses mots, et si elle a ouvert l'exemple. Sans cela, une
  réussite ne dit rien de l'hypothèse, qui porte sur l'exemple.

### E2 — Karim, Sylvie · menu bas contre accordéons (#171)

- **Hypothèse.** Quatre destinations nommées se parcourent plus vite que dix
  sections repliables.
- **Départ.** Guide **fermé**, onglet Carte. Le guide porte un bouton
  « Ajouter mes sorties » qui mène droit à l'import dans les deux
  dispositions : le laisser ouvert ne mesure plus la navigation.
- **Tâche.** « Ajoutez la sortie que vous avez faite dimanche. »
- **Réussite (binaire).** Le sélecteur de fichier s'ouvre sans que
  l'observateur ait prononcé un mot.
- **À observer aussi (#171), sans réussite ni échec** : où la personne va pour
  changer de zone, et où elle va pour ajouter un parcours à suivre. Noter le
  premier onglet touché.
- **État.** Les onglets sont en service depuis le 22/08, sur décision de Cédric.
  L'autre disposition reste servie par `?maquette=accordeons` ; son guide y parle
  encore d'« onglets » qu'elle n'a pas, une raison de plus de le fermer avant.

### E3 — Jeanine, Farid · trois choix nommés contre curseur (#174)

- **Hypothèse.** « Précis / Normal / Souple » se règle, là où « 25–100 m »
  ne se règle pas.
- **Départ.** Mode **complet**, une zone et une sortie chargées. En mode simple,
  la section « Comptage » n'existe pas ; sans données, elle est repliée.
- **Tâche.** « Votre montre est imprécise sous les arbres et vos sorties ne
  comptent pas. Réglez ça. »
- **Réussite (binaire).** « Souple » est choisi, sans explication de
  l'observateur.

### E4 — Théo, Jeanine · mode simple (#173)

- **Hypothèse.** Un mode réduit permet une tâche complète en autonomie à un
  enfant de neuf ans et à une personne âgée.
- **Départ.** Mode simple et gros texte réglés d'avance, la zone et **sa propre
  balade** déjà chargées, l'application rouverte. Pas l'exemple : ses sorties
  sont fictives, et la question n'aurait pas de réponse vraie.
- **Tâche.** « Montre-moi où tu as marché. »
- **Réussite (binaire).** La personne pose le doigt sur le tracé de sa balade,
  sans aide.
- **Critère changé le 30/12, avant toute séance.** L'ancien, « la trace apparaît
  colorée sur la carte », était rempli dès l'ouverture, sans que personne touche
  l'écran : il ne pouvait pas échouer (CLAUDE.md §1).

### E5 — Tous · confidentialité mise en scène (#178)

- **Hypothèse.** Dire précisément ce qui sort augmente la confiance, au lieu
  de l'entamer.
- **Tâche.** Lecture d'« À propos », puis : « Que sait-on de vous ici ? »
- **Réussite (binaire).** La personne distingue spontanément ses traces (qui
  ne partent pas) des fonds de carte (qui viennent de l'IGN).

---

## Les règles de rigueur

1. **Un critère binaire, décidé avant.** Écrit dans ce document, pas
   reconstruit après coup à la lumière de ce qu'on a vu.
2. **Une hypothèse par test.** Cinq changements simultanés ne disent pas
   lequel a agi.
3. **On ne guide pas.** On note où la personne s'arrête, et on se tait. Le
   silence de l'observateur fait partie du protocole.
4. **Aucun seuil a priori.** On ne décide pas d'avance qu'« il faut 4/5 » :
   on regarde ce qui s'est passé, et on écrit ce qu'on en conclut.
5. **On note ce qui infirme.** Une session qui contredit une hypothèse de
   sprint fait replanifier, elle ne se range pas dans les cas particuliers.

---

## Le préalable, et ce qu'il est devenu

Ce document exigeait que #171 (menu bas) **ne soit pas industrialisé avant E2** :
la refonte la plus lourde du backlog reposait sur un jugement de conception, pas
sur une mesure. Cédric a choisi de ne pas attendre, et les onglets sont la
disposition par défaut depuis le 22/08.

L'hypothèse est donc adoptée, pas validée. E2 garde son objet : si les personnes
ne trouvent pas où ajouter une sortie, on replanifie.

Un plan qui ne prévoit pas d'avoir tort n'est pas un plan.

---

## Ce que ce document ne dit pas

L'invitation, le déroulé et la grille d'observation sont hors
du dépôt, dans un document que Cédric tient. Le dépôt est public : **aucun
prénom, aucun trajet, aucune note brute n'y entre**, seulement ce qu'on conclut.

Qui invite, qui observe et quand : Cédric.
