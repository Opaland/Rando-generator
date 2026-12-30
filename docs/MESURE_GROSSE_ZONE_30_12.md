# Ouvrir la zone la plus lourde, mesuré (#1125, #1126, #1127)

La Savoie est la plus lourde des 31 zones que le site sert : 535 itinéraires
affichés (571 relations), 25 425 chemins peints, 687 000 points.

Mesuré le 30/12 avec son extrait réel (branche `donnees-zones`), sur un build
de production servi par `vite preview`, dans Chromium sans tête, fenêtre de
1 280 × 800, processeur ralenti ×4 (CDP). L'extrait vient du disque local : **le
temps de téléchargement n'est pas compté**, et la Savoie pèse 3,4 Mo compressés.
Deux exécutions de chaque version, alternées ; les deux valeurs sont données.
« Avant » est la 1.7.0 ; « après » a été mesuré sans minification.

| | avant | après |
|---|---:|---:|
| choisir la zone : la liste s'affiche | 8,1 / 8,2 s | **4,1 / 5,1 s** |
| … et plus rien ne bloque | 12,3 / 12,3 s | **6,5 / 7,7 s** |
| temps bloqué, en tout | 11,8 / 11,7 s | **5,9 / 7,2 s** |
| plus longue tâche bloquante | 4,0 / 4,1 s | 2,7 / 3,5 s |
| recharger la page : la liste s'affiche | 7,8 / 8,4 s | **5,4 / 5,7 s** |
| … et plus rien ne bloque | 15,9 / 17,4 s | **7,5 / 8,2 s** |
| envoi au calcul de progression | 0,7 / 0,7 s | **0,04 / 0,08 s** |
| vider le filtre de la liste | 0,41 / 0,40 s | 0,17 / 0,30 s |

## Où passait le temps

1. **La carte recevait trois fois les tracés de la zone** à l'ouverture : avec
   les itinéraires, avec le choix des réseaux, avec la progression. Une seule
   fois maintenant. Le même envoi partait aussi à l'ouverture d'une fiche et à
   chaque point GPS d'une sortie enregistrée.
2. **La géométrie voyageait point par point** vers le worker et vers
   IndexedDB. Elle tient dans un `Float64Array`, sans perte.
3. **La liste** refaisait le chaînage d'un même itinéraire pour chaque
   lecteur, et redessinait chaque ligne à chaque lettre.

L'appariement, le chaînage et les tracés peints ont été comparés avant et après
sur les extraits de Savoie, Haut-Rhin, Loire et Rhône : résultats identiques.

## Ce qui n'a pas bougé

- **Cocher ou décocher un réseau bloque toujours 1,8 s** : les tracés changent
  vraiment, donc repartent. MapLibre les recopie objet par objet. Lui donner un
  texte par une adresse `blob:` l'éviterait, mais il faudrait l'ouvrir dans la
  politique de sécurité (`connect-src`).
- **La fluidité du déplacement de la carte** n'est pas mesurable ici : 11 à
  13 images par seconde avant comme après, avec un rendu logiciel, sans carte
  graphique. Il faut un vrai téléphone.
- L'attente du réseau, qui domine sur une mauvaise connexion.
