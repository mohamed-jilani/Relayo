/** Connexion Google et base Firestore. Chargé seulement quand on en a besoin. */
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth'
import {
  clearIndexedDbPersistence, collection, connectFirestoreEmulator, doc, initializeFirestore, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, terminate, waitForPendingWrites, writeBatch,
} from 'firebase/firestore'
import { FIREBASE } from './config'
import type { Depot } from './depot'
import type { Collection, Donnees, Ecriture } from './types'

const app = initializeApp(FIREBASE)
const auth = getAuth(app)
auth.languageCode = 'fr'
// La copie locale garde les fiches lisibles sans réseau. Les écritures partent quand il revient.
export const base = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

const EMULATEUR = import.meta.env.VITE_EMULATEUR === 'oui'
if (EMULATEUR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(base, '127.0.0.1', 8080)
}

export interface Compte { uid: string; nom: string; email: string }

export const suivreCompte = (f: (c: Compte | null) => void) =>
  onAuthStateChanged(auth, u => f(u && { uid: u.uid, nom: u.displayName ?? '', email: u.email ?? '' }))

export async function connecter() {
  if (EMULATEUR) {
    const email = new URLSearchParams(location.search).get('compte') ?? 'essai@example.com'
    await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true })))
    return
  }
  const google = new GoogleAuthProvider()
  google.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(auth, google)
}

/** Attend les dernières écritures, puis efface la copie locale : elle contient des codes de porte. */
export async function deconnecter() {
  await waitForPendingWrites(base)
  await signOut(auth)
  await terminate(base)
  await clearIndexedDbPersistence(base).catch(() => { /* un autre onglet est ouvert : il l'effacera */ })
}

const COLLECTIONS: Collection[] = ['membres', 'clients', 'forfaits', 'missions']
const LOT_MAX = 450 // Firestore accepte 500 écritures par lot

export class DepotFirestore implements Depot {
  constructor(private uid: string) {}

  ecouter(surDonnees: (d: Donnees, aJour: boolean) => void, surErreur: (e: unknown) => void) {
    const recu: Partial<Donnees> = {}, frais = new Set<Collection>()
    const arrets = COLLECTIONS.map(col => onSnapshot(collection(base, 'espaces', this.uid, col), { includeMetadataChanges: true }, s => {
      recu[col] = Object.fromEntries(s.docs.map(x => [x.id, x.data()])) as never
      if (s.metadata.fromCache) frais.delete(col)
      else frais.add(col)
      if (COLLECTIONS.every(c => recu[c])) surDonnees({ ...recu } as Donnees, frais.size === COLLECTIONS.length)
    }, surErreur))
    return () => arrets.forEach(f => f())
  }

  async ecrire(lot: Ecriture[]) {
    for (let i = 0; i < lot.length; i += LOT_MAX) {
      const b = writeBatch(base)
      for (const e of lot.slice(i, i + LOT_MAX)) {
        const r = doc(base, 'espaces', this.uid, e.col, e.id)
        if (e.doc) b.set(r, e.doc)
        else b.delete(r)
      }
      await b.commit()
    }
  }
}
