# Espace chef d'équipe

Application web installable (Android et iPhone) pour planifier les missions de ménage, suivre la journée et remplacer une personne absente.

## Lancer

```bash
npm install
npm run dev            # l'application en local
npm test               # les règles du métier
npm run build          # la version à mettre en ligne, dans dist/
npm run build:apercu   # une seule page HTML à partager, dans dist-apercu/
```

## Où est quoi

| Fichier | Rôle |
|---|---|
| `src/config.ts` | Le nom de l'application et les délais (retard, sans réponse) |
| `src/types.ts` | Les données : membres, clients, forfaits, missions |
| `src/regles.ts` | Les règles : disponibilités, remplacement, forfaits, alertes. Testées dans `regles.test.ts` |
| `src/depot.ts` | Où les données sont gardées |
| `src/exemples.ts` | Les données inventées |
| `src/ecrans/` | Les écrans |

## État

- L'espace chef d'équipe marche avec des données d'exemple, gardées dans le navigateur.
- Pas encore là : connexion Google, base partagée, notifications, espace membre, photos.
- Pour brancher Firebase : écrire une classe qui suit l'interface `Depot` (`ecouter`, `ecrire`) avec Firestore, puis passer `EXEMPLE` à `false` dans `src/magasin.ts`. Chaque collection de `Donnees` devient une collection Firestore.
- Les codes de porte sont dans la fiche client. Quand l'espace membre existera, il faudra les mettre dans un document séparé, car les règles Firestore protègent un document entier et pas un champ.
