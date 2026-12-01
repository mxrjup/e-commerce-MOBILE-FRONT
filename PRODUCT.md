# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

Une seule application Expo / React Native (Expo SDK 58, React Native 0.88, Expo Router), livrée en APK Android et ouverte sur iPhone via Expo Go. Le design suit les codes de chaque système : conventions Android (Material) sur Android, conventions iOS sur iPhone. Orientation portrait uniquement.

## Users

Client grand public qui veut acheter un PC, un smartphone, un composant ou un accessoire sans être expert. Il achète depuis son téléphone, compare quelques produits, a besoin d'être guidé dans les caractéristiques techniques et veut payer simplement.

Public secondaire : le jury de soutenance du projet IWA (DaMS5, Polytech Montpellier), qui évalue l'application en démonstration sur un téléphone.

## Product Purpose

log est la boutique en ligne de matériel informatique et de téléphonie d'un projet d'école. L'application mobile est le canal client : parcourir le catalogue, trouver un produit, choisir sa déclinaison, le mettre au panier, payer, puis suivre sa commande et contacter le service client.

Le succès : un parcours d'achat complet, clair et sans friction, de l'accueil au paiement, présentable en démonstration.

## Positioning

Une boutique tech classique et complète, sans promesse différenciante particulière. La qualité attendue tient dans un parcours soigné et cohérent, pas dans un concept commercial.

## Operating Context

- Démonstration en soutenance sur un émulateur Android ou un téléphone, contre l'environnement de production de l'équipe.
- Navigation possible sans compte (catalogue, recherche, fiche produit, panier invité) ; connexion requise pour commander, suivre ses commandes, ses notifications et le SAV.
- Connexion et inscription sur la page hébergée de Keycloak (realm `ecommerce`), ouverte dans le navigateur du téléphone.
- Paiement sur la page hébergée Stripe Checkout (mode test), avec retour dans l'application.

## Capabilities and Constraints

Fonctions existantes, à conserver :

- Accueil ; catalogue avec filtres combinables (catégorie, marque, univers) et rubriques ; recherche avec recherches récentes.
- Fiche produit : galerie de photos par variante, choix de la variante (couleur, capacité, disposition…), prix TTC, stock, caractéristiques, accessoires associés, avis clients (note moyenne, liste affichée à la demande, dépôt d'un avis connecté), alerte « Être averti » (retour en stock, baisse de prix).
- Cartes produit avec note moyenne et nombre d'avis.
- Panier (invité ou connecté) avec accessoires suggérés ; tunnel de commande : adresse, mode de livraison (standard, express, point relais, retrait), minimum de commande et frais de port lus dans les Paramètres de la boutique.
- Commandes : historique, détail, facture Stripe, suivi transporteur.
- Notifications et alertes suivies ; SAV (tickets et fil de discussion) ; profil et carnet d'adresses.

Contraintes :

- Les données viennent des API du backend (passerelle `/api`) : prix, stocks, avis, frais de port. Rien n'est codé en dur.
- Les pages Keycloak et Stripe sont hébergées : l'application ne peut pas les redessiner entièrement.
- Interface entièrement en français ; prix en euros TTC.
- Le back-office web sera redesigné plus tard, séparément ; ce redesign porte sur l'application mobile seulement.

## Brand Commitments

- Le nom **log** est conservé.
- Le logo actuel (bûche) n'est pas définitif et pourra être refait plus tard.
- L'identité visuelle actuelle (palette ambre et bois, typographie Manrope, style général) est explicitement abandonnée par décision du 1er décembre 2026 : elle ne contraint pas le redesign. `design/DESIGN-log.md` et `DESIGN.md` décrivent l'ancien système et seront remplacés.

## Evidence on Hand

- Catalogue réel en production : 42 produits publiés et leurs variantes, avec photos officielles des fabricants (usage temporaire pour la démonstration, non libres de droits).
- Avis de démonstration sur les produits, commandes et tickets SAV de démonstration en production.
- Captures de l'application actuelle : `IWA/captures/mobile-avant-redesign/` (dossier de suivi de Wassim, hors dépôt).
- Bibliothèque d'inspiration : `IWA/inspiration - mobile/` (hors dépôt).
- Aucun témoignage, chiffre de clientèle, label ou partenariat réel : ne pas en inventer.

## Product Principles

1. Le parcours d'achat d'abord : trouver, choisir, payer, suivre, chaque étape claire et courte.
2. Guider sans jargon : un client non expert doit comprendre ce qu'il achète et ce qui distingue deux variantes.
3. Toujours dire la vérité des données : prix, stock, frais et délais viennent de l'API, jamais d'une promesse décorative.
4. Respecter chaque plateforme : un utilisateur Android et un utilisateur iPhone retrouvent leurs repères.

## Accessibility & Inclusion

Pas d'exigence réglementaire établie. Les libellés d'accessibilité existants (environ 85 `accessibilityLabel`) et les zones tactiles d'au moins 44 px sont à conserver.
