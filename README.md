# Crafting QOL

Module Foundry 14 pour le suivi des projets d’artisanat Pathfinder 2e. Il utilise les jets natifs de la fiche, y compris leur mode de dés.

## Installation

Dans **Installer un module**, colle cette URL de manifeste puis active Crafting QOL dans ton monde.

`https://github.com/whspacebob-ship-it/crafting-qol/releases/latest/download/module.json`

## Utilisation

1. Lance le jet d’Artisanat PF2e depuis la fiche. Sur une réussite, le MJ clique sur **Suivre ce projet** dans le chat. Le module enregistre le prix, la quantité, les matériaux et la réduction quotidienne du résultat. Indique 0 jour de préparation si cette étape a déjà eu lieu. Le module débite les matériaux sauf si le MJ indique qu’ils ont déjà été payés séparément. Si la carte PF2e a déjà livré l’objet, ne crée pas de projet pour ce jet.
2. Dans les outils de scène, ouvre **Crafting QOL → Projets**. Coche les projets qui avancent en parallèle et saisis le nombre de jours. Chaque personnage peut travailler sur un projet par opération. Les jours de préparation restants sont comptés en premier. Les jours suivants réduisent le coût restant selon le degré de réussite, le niveau et le rang de maîtrise. Le solde peut descendre jusqu’à zéro.
3. Laisse **Avancer l’horloge du monde** coché pour ajouter 24 heures par jour, une seule fois pour toute la sélection. Décoche-le si ces jours ont déjà été comptés par un calendrier ou par le MJ.
4. Clique sur **Payer et recevoir** quand l’objet est prêt. Le solde est déduit et l’objet est ajouté à l’inventaire. Le MJ et les propriétaires du personnage peuvent consulter le suivi dans le chat et le tableau.

L’échec critique et les fabrications spéciales restent sur leur parcours PF2e. Les recettes génériques de parchemins ou de baguettes qui ouvrent un sélecteur de sort se terminent depuis la carte PF2e. En cas d’interruption, reprends depuis le même projet. Si le portefeuille ou l’horloge a changé entre-temps, vérifie leur état avant de reprendre.

## English

On a successful native Craft check, the active GM selects **Track this project**. Enter any remaining setup days and indicate whether materials were paid separately. In **Crafting QOL → Projects**, select one project per character and record days. The same advancement adds only one block of world time for parallel projects. Uncheck the clock option if that time has already passed. After setup, **Pay and receive** charges the discounted balance and delivers the item. Owners and GMs can read the project cards. Critical failures, special crafting and generic wand or scroll recipes that need a spell picker use the native PF2e workflow.

Avec **QOL MJ 1.9.0** ou ultérieur, ouvre **Actions rapides → Temps libre** pour avancer l’artisanat, l’apprentissage de sorts et le réentraînement dans la même opération. Utilise des jours entiers si un projet d’artisanat est sélectionné.

With **QOL MJ 1.9.0** or later, use **Quick actions → Downtime** to progress crafting, spell learning and retraining together. Use whole days when a crafting project is selected.

## Licence

Le code original et la documentation du module sont sous [GNU General Public License version 3 uniquement](LICENSE) (GPL-3.0-only).
