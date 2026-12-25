# EnerGénie6P

Application de répétition espacée et cartes de révision. Aucun cours professionnel préchargé ni clé d'IA inclus.

L'application continue dans une nouvelle version : https://houss.in/pe/

| Adresse | Contenu | Source |
|---|---|---|
| https://jul1n.github.io/energenie6p/ | Page passerelle : compte les paquets de ce navigateur et les met dans un fichier que la nouvelle application sait lire | `passerelle/` |
| https://jul1n.github.io/energenie6p/application/ | L'ancienne application, complète, avec les mêmes données | `src/` |
| https://jul1n.github.io/energenie6p/decouvrir/ | Réservée à une présentation, pas encore faite | `passerelle/public/decouvrir/` |

## Passerelle

Elle lit `energenie6p-decks-v1` et `srs-auth-storage`, n'écrit jamais dans le stockage et n'envoie rien. Si le contenu est abîmé, elle propose une copie brute.

- `passerelle/public/` est copié tel quel à la racine du site. Dès que `decouvrir/index.html` y existe, la passerelle affiche un lien vers cette page.
- `passerelle/public/sw.js` remplace l'ancien service worker : même adresse, à ne pas déplacer ni supprimer, sinon des téléphones garderaient l'ancienne page. L'application a le sien, limité à `/energenie6p/application/`.
- `jul1n.github.io` est partagé avec d'autres sites : ne supprimer que les caches de ce projet.
- Garder ce dépôt public et la passerelle en ligne : c'est le seul accès aux cartes restées dans les navigateurs.

## L'ancienne application sans compte

Tout se passe dans le navigateur : révision, quiz, création et import de cartes (Anki, CSV, JSON).

Paramètres, « Ma progression dans un fichier » télécharge les paquets, les dates de révision, la série et les statistiques. Le même bouton les ajoute dans un autre navigateur sans rien effacer. Le format, `energenie-sauvegarde`, est aussi lu par la nouvelle application, https://houss.in/pe/.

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

`npm run dev` ouvre l'application ; `npx vite --config passerelle/vite.config.mjs` ouvre la passerelle. `npm run build` place la passerelle dans `dist/` et l'application dans `dist/application/`.

Chaque envoi sur `main` lance les tests, puis publie le site si tout passe.

## Licence

Le code est sous [licence MIT](LICENSE). En sont exclus les cours, documents et images de tiers, qui restent la propriété de leurs auteurs, ainsi que les paquets importés ou partagés par les utilisateurs. Les bibliothèques utilisées gardent leur propre licence.
