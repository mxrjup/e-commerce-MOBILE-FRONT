---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: []
---

## Scope
Application mobile client log (Expo, adaptive Android et iOS), tout le parcours d'achat. Mode : Operate. Thème clair seulement (décision du 1er déc. 2026). Ne doit pas être chargé.

## Direction contract
THESIS: log tient le registre de vos achats : tout ce qui touche à l'argent (prix, remises, panier, commande, confirmation) se lit comme un ticket de caisse exact et net. Refuse la boutique générique à cartes ombrées et bannières colorées.
OWN-WORLD: papier blanc froid #FFFFFF, fond de ticket #F6F5F1, encre #141414, gris thermique #7A766E, filets #E4E1DA ; un seul bleu « encre de tampon » #2533C9 pour toute action et tout état actif ; promos #B3261E, offert #1F7A4A. Police système de la plateforme pour l'interface, JetBrains Mono en chiffres tabulaires pour tous les montants, références et dates. Pointillés de caisse entre libellé et montant, bord déchiré en zigzag, tampon « PAYÉ ». Grille produit en filets fins, pas de cartes ombrées. Logo « log. » au point bleu.
STORY: le client trouve un produit, comprend son prix exact (remise, éco-participation, total), choisit sa variante, voit son panier comme un ticket qui se remplit, paie sur Stripe et reçoit un ticket tamponné, puis suit sa commande étape par étape.
FIRST VIEWPORT: Catalogue : en-tête « log. » et panier, recherche, pastilles de rubriques, grille 2 colonnes en filets (photo, marque, nom, « dès …… prix »), mini-ticket déchiré du panier au-dessus de la barre d'onglets ; l'action principale est la barre d'onglets et l'ajout depuis la fiche.
FORM: Le ticket de caisse, position 5 de la liste fondée du premier tirage (assigné), affiné en maquettes finies (finals/ticket.html, ticket-parcours.html). seed:7c648e026dcd6dbf
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Signature
Le ticket : mini-ticket du panier, détail du prix sur la fiche, ticket du panier, ticket tamponné « PAYÉ » à la confirmation. Suivi de commande : étape en cours en bleu, étapes à venir en pointillés.

## Unresolved
Logo définitif à refaire plus tard. Back-office à aligner ensuite.
