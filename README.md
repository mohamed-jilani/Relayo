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
| `src/depot.ts` | Où les données sont gardées (navigateur ou Firestore) |
| `src/firebase.ts` | Connexion Google et base Firestore |
| `src/magasin.ts` | L'état de l'application : session, lecture, écriture |
| `firestore.rules` | Qui peut lire et écrire dans la base |
| `src/exemples.ts` | Les données inventées |
| `src/ecrans/` | Les écrans, dont la page de présentation (`Presentation.tsx`) |
| `src/vitre.ts` | Le dessin de la vitre embuée de la page de présentation |

## Mettre en ligne

```bash
npm install
npm run build
firebase deploy        # le site et les règles de sécurité
```

## Les données

Chaque chef d'équipe a son espace : `espaces/{compte}/membres|clients|forfaits|missions/{id}`. Les règles Firestore refusent tout accès à l'espace d'un autre compte.

Pour travailler sans toucher à la vraie base : `firebase emulators:start --only auth,firestore`, puis `VITE_EMULATEUR=oui npm run dev` (sous PowerShell : `$env:VITE_EMULATEUR='oui'; npm run dev`).

## État

- L'espace chef d'équipe marche avec un compte Google ou avec des données d'exemple.
- Pas encore là : espace membre, notifications, photos.
- Les codes de porte sont dans la fiche client. Quand l'espace membre existera, il faudra les mettre dans un document séparé, car les règles Firestore protègent un document entier et pas un champ.
