# Design

## Source de vérité
- État : actif. Refonte du 1er décembre 2026, direction « le ticket de caisse ».
- Surface : application mobile Expo (Android et iPhone), thème clair seulement.
- Produit : voir [PRODUCT.md](PRODUCT.md). Contrat de direction : [.impeccable/surfaces/src-app.md](.impeccable/surfaces/src-app.md).
- Code : `src/constants/theme.ts` (jetons), `src/components/shared/` (composants partagés).
- L'ancienne charte ambre et bois est abandonnée ; [design/DESIGN-log.md](design/DESIGN-log.md) reste comme archive.

## Idée
log tient le registre de vos achats : tout ce qui touche à l'argent (prix, remises, panier, commande, confirmation) se lit comme un ticket de caisse, net et exact. Le reste de l'app reste calme et aéré.

## Couleurs
| Rôle | Valeur | Usage |
|---|---|---|
| Papier | `#FFFFFF` | fond de tous les écrans |
| Ticket | `#F6F5F1` | papier des tickets, champ de recherche |
| Encre | `#141414` | texte, pastille sélectionnée |
| Secondaire / atténué | `#4A4741` / `#716D65` | textes secondaires, libellés |
| Filets | `#E4E1DA` / `#CFCBC2` | séparations, bordures de contrôles |
| Encre de tampon | `#2533C9` | **seule** couleur d'action et d'état actif |
| Sélection | `#E8EAFB` | fond d'un état actif |
| Promo / erreur | `#B3261E` | remises, prix barrés, erreurs, suppression |
| Offert / succès | `#1F7A4A` | livraison offerte, livré, en stock |

## Typographie
- Interface : police du système (Roboto sur Android, SF sur iPhone), échelle `Type` de `theme.ts`.
- Montants, références, dates : JetBrains Mono (OFL, embarquée dans `assets/fonts`), chiffres tabulaires.
- Libellés : petites capitales en mono espacé (`Type.label`).

## Composants
- `ticket/` : `Receipt` (papier ticket, bord déchiré), `ReceiptRow` (libellé, pointillés, montant), `Leader`, `TornEdge`, `Stamp` (« PAYÉ »), `MiniCartReceipt`, `FreeShippingGauge`, `OrderTimeline`.
- `ui/` : `Button` (principal bleu, secondaire bordé, discret, danger), `Chip`, `Icon` (jeu SVG maison, trait 1,75), `ListRow`, `StatusPill`.
- `navigation/` : `AppHeader` (logo « log. » ou retour, panier avec compteur), `TabBar` (Accueil, Catalogue, Panier, Compte ; pastille Material sur Android, teinte sur iPhone).
- Grille produit à filets fins, deux colonnes, pas de cartes ombrées.

## Règles
- Le bleu ne sert qu'aux actions et aux états actifs.
- Pas de cartes encadrées pour structurer une page : filets fins et espace.
- Les montants sont toujours en mono, alignés à droite avec pointillés quand ils sont sur un ticket.
- Aucune promesse que les données ne portent pas (délais de livraison, dates de fin de promo).
- Zones tactiles de 48 au minimum ; libellés d'accessibilité sur toute commande dessinée.
- Le logo est provisoire et pourra être redessiné.
