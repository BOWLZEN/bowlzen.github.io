# Connecter les commandes BOWLZEN à Google Sheets

Le connecteur écrit dans le classeur dont l'ID est configuré dans `Code.gs`, en ciblant exactement l'onglet `gid=1222756752`.

## Configuration (à faire une seule fois)

1. Ouvre la feuille Google Sheets avec le compte qui doit recevoir les commandes.
2. Dans Google Sheets, ouvre **Extensions → Apps Script**.
3. Remplace le contenu de `Code.gs` par le contenu du fichier `google-apps-script/Code.gs` dans ce dépôt GitHub.
4. Enregistre le projet.
5. Clique sur **Déployer → Nouveau déploiement**.
6. Sélectionne **Application Web**.
7. **Exécuter en tant que : Moi**.
8. **Qui a accès : Toute personne**. C'est nécessaire pour que le formulaire public du site puisse soumettre des commandes. Garde la feuille elle-même privée.
9. Clique sur **Déployer**, accepte les autorisations Google, puis copie l'URL terminant par `/exec`.

## Dernière étape

Transmets-moi l'URL `/exec` créée par Google. Je la placerai dans le site et vérifierai l'intégration.

## Données enregistrées

Chaque commande ajoute une ligne avec la date, un numéro de commande, le client, le téléphone, l'adresse, les articles et quantités, le mode de livraison, le sous-total, les frais, le total, les instructions et le statut « Nouvelle ». Le script réutilise les colonnes existantes dont les noms correspondent et ajoute les en-têtes manquants à droite.

## Confidentialité et sécurité

- Ne partage pas la feuille publiquement ; seul le Web App est exposé pour recevoir les commandes.
- L'URL `/exec` sera visible dans le code public du site : c'est un point d'entrée public. Le script valide et limite les champs, refuse un champ piège anti-spam et neutralise les saisies pouvant devenir des formules.
- Pour une boutique en production, ajoute un CAPTCHA ou un mécanisme anti-robot et surveille les soumissions.
- Ne place jamais le mot de passe de ton compte Google dans le code du site.
