# EnerGénie6P

Application de répétition espacée et cartes de révision. Aucun cours professionnel préchargé ni clé d'IA inclus.

Site : https://jul1n.github.io/energenie6p/

## Ce qui marche sans compte

Tout se passe dans le navigateur : révision, quiz, création et import de cartes (Anki, CSV, JSON).

Paramètres, « Ma progression dans un fichier » télécharge les paquets, les dates de révision, la série et les statistiques. Le même bouton les ajoute dans un autre navigateur sans rien effacer. Le format, `energenie-sauvegarde`, est aussi lu par energenie6-srs-web-lite.

## Comptes, partage et Communauté

Ces fonctions demandent une base Supabase (`VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`). Si elle ne répond pas, l'application le dit, masque ces fonctions et les réactive seule à son retour.

La synchronisation lit la version en ligne, garde la révision la plus récente de chaque carte, puis n'écrit que les différences.

## IA

Facultative, avec votre propre clé Google Gemini ou Groq, à saisir dans Paramètres. La clé reste dans l'onglet (`sessionStorage`) et n'est envoyée qu'au fournisseur choisi.

## Développement

```
npm ci
npm test
npm run build
```

Chaque envoi sur `main` lance les tests, puis publie le site si tout passe.

## Licence

Le code est sous [licence MIT](LICENSE). En sont exclus les cours, documents et images de tiers, qui restent la propriété de leurs auteurs, ainsi que les paquets importés ou partagés par les utilisateurs. Les bibliothèques utilisées gardent leur propre licence.
