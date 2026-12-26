# Relayo

Application web installable (Android et iPhone) pour planifier les missions de ménage, suivre la journée et remplacer une personne absente. Chaque membre a son espace pour répondre, voir ses missions et noter ses absences.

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
| `src/partage.ts` | Ce qu'un membre peut voir et ce qu'il peut envoyer. Testé dans `partage.test.ts` |
| `src/firebase-membres.ts` | Invitations et échanges entre chef d'équipe et membres |
| `src/membre.ts` | L'état de l'espace membre |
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

Un membre ne lit jamais ces quatre collections. L'application du chef d'équipe écrit pour lui des copies réduites :

| Chemin | Contenu | Qui lit |
|---|---|---|
| `invitations/{code}` | Un lien à usage unique, valable sept jours | Toute personne connectée qui a le code |
| `liens/{chef}_{membre}` | Le compte Google relié à une fiche membre | Les deux personnes |
| `espaces/{chef}/partages` | Une mission vue par un membre. L'adresse arrive une fois confirmé | Ce membre |
| `espaces/{chef}/secrets` | Codes et clés, de la veille jusqu'à la validation | Ce membre |
| `espaces/{chef}/profils` | Ses disponibilités | Ce membre |
| `espaces/{chef}/signaux` | Ses réponses, que l'application du chef d'équipe applique puis efface | Les deux personnes |

Il n'y a pas de serveur : une réponse attend dans `signaux` tant que le chef d'équipe n'a pas ouvert l'application.

Pour travailler sans toucher à la vraie base : `firebase emulators:start --only auth,firestore`, puis `VITE_EMULATEUR=oui npm run dev` (sous PowerShell : `$env:VITE_EMULATEUR='oui'; npm run dev`).

## État

- L'espace chef d'équipe et l'espace membre marchent avec un compte Google ou avec des données d'exemple.
- Pas encore là : notifications, photos.
