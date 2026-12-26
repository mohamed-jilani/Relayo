import { useEffect, useState, useSyncExternalStore } from 'react'
import { minutes, versJour } from './dates'
import { appliquer, DepotLocal, type Depot } from './depot'
import { exemples, HEURE_EXEMPLE } from './exemples'
import { completerForfaits } from './regles'
import type { Compte } from './firebase'
import type { Donnees, Ecriture } from './types'

/** L'aperçu à partager n'a pas de compte : il montre seulement les exemples. */
export const APERCU = import.meta.env.MODE === 'apercu'

export type Session =
  | { phase: 'chargement' | 'accueil' }
  | { phase: 'erreur'; texte: string }
  | { phase: 'exemple' }
  | { phase: 'compte'; compte: Compte }

const VIDE: Donnees = { membres: {}, clients: {}, forfaits: {}, missions: {} }
let session: Session = { phase: 'chargement' }
let donnees = VIDE
let depot: Depot | null = null
let arreter = () => {}
let jourComplete = ''

const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach(f => f())
const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
const passer = (s: Session) => { session = s; prevenir() }
export const useSession = () => useSyncExternalStore(suivre, () => session)
export const useDonnees = () => useSyncExternalStore(suivre, () => donnees)
export const lire = () => donnees

/** Rempli par l'écran principal, pour afficher un échec d'enregistrement. */
export const signaler = { echec: (_texte: string) => {} }

// ——— Horloge ———

const ouvertA = Date.now()
/** L'heure vraie, sauf dans les exemples où la journée commence toujours à 10 h 20. */
export function maintenant(): number {
  if (session.phase !== 'exemple') return Date.now()
  const d = new Date(ouvertA)
  d.setHours(0, minutes(HEURE_EXEMPLE), 0, 0)
  return d.getTime() + Date.now() - ouvertA
}
export const aujourdhui = () => versJour(new Date(maintenant()))

/** L'heure courante, relue chaque demi-minute pour faire apparaître les retards. */
export function useHeure() {
  const [t, regler] = useState(maintenant)
  useEffect(() => { const i = setInterval(() => { regler(maintenant()); completer() }, 30000); return () => clearInterval(i) }, [])
  return t
}

// ——— Lire et écrire ———

export function ecrire(lot: Ecriture[]) {
  if (!lot.length || !depot) return
  donnees = appliquer(donnees, lot)
  prevenir()
  depot.ecrire(lot, donnees).catch(e => { console.error(e); signaler.echec("L'enregistrement a échoué. Réessayez.") })
}

let aJour = false
/** Une fois par jour, crée les prochains passages des forfaits. Jamais à partir d'une copie locale ancienne. */
function completer() {
  if (!aJour || jourComplete === aujourdhui()) return
  jourComplete = aujourdhui()
  ecrire(completerForfaits(donnees, maintenant()))
}

function ouvrir(d: Depot, s: Session) {
  arreter()
  depot = d; aJour = false; jourComplete = ''
  session = s.phase === 'compte' ? { phase: 'chargement' } : s
  arreter = d.ecouter((x, frais) => {
    // Copie locale vide : on attend le serveur plutôt que d'afficher « aucune mission ».
    if (!frais && session.phase === 'chargement' && Object.values(x).every(c => !Object.keys(c).length)) return
    donnees = x; aJour = frais
    session = s
    prevenir()
    completer()
  }, e => { console.error(e); passer({ phase: 'erreur', texte: 'Vos données ne sont pas accessibles pour le moment.' }) })
}

// ——— Entrer et sortir ———

const CLE_MODE = 'chef-equipe:mode'
const mode = (v?: string | null) => { try {
  if (v === undefined) return localStorage.getItem(CLE_MODE)
  if (v) localStorage.setItem(CLE_MODE, v); else localStorage.removeItem(CLE_MODE)
} catch { /* sans importance */ } return null }

export function essayerExemples() {
  mode('exemple')
  ouvrir(new DepotLocal(() => exemples(aujourdhui())), { phase: 'exemple' })
}

export function reprendreExemples() {
  donnees = exemples(aujourdhui())
  prevenir()
  void depot?.ecrire([], donnees)
}

export function quitterExemples() {
  mode(null)
  if (APERCU) { arreter(); depot = null; donnees = VIDE; return passer({ phase: 'accueil' }) }
  location.replace(location.pathname)
}

export async function demarrer() {
  if (mode() === 'exemple') return essayerExemples()
  if (APERCU) return passer({ phase: 'accueil' })
  try {
    const fb = await import('./firebase')
    fb.suivreCompte(c => {
      if (session.phase === 'exemple' || sortie) return
      if (c) ouvrir(new fb.DepotFirestore(c.uid), { phase: 'compte', compte: c })
      else { arreter(); arreter = () => {}; depot = null; donnees = VIDE; passer({ phase: 'accueil' }) }
    })
  } catch (e) { console.error(e); passer({ phase: 'erreur', texte: "L'application n'a pas pu se charger." }) }
}

/** Rend un message si la connexion n'a pas abouti. */
export async function connecterGoogle(): Promise<string> {
  if (APERCU) return ''
  try { await (await import('./firebase')).connecter(); return '' } catch (e) {
    const code = (e as { code?: string }).code ?? ''
    if (/popup-closed|cancelled-popup/.test(code)) return ''
    console.error(e)
    if (/popup-blocked/.test(code)) return 'Le navigateur a bloqué la fenêtre Google. Autorisez les fenêtres pour ce site, puis réessayez.'
    if (/network/.test(code)) return 'Pas de réseau. Réessayez quand il revient.'
    if (/operation-not-allowed|configuration-not-found/.test(code)) return "La connexion Google n'est pas encore activée dans Firebase."
    return "La connexion n'a pas marché. Réessayez."
  }
}

/** Vrai pendant la déconnexion : la page d'accueil attend que la copie locale soit effacée. */
let sortie = false
export async function seDeconnecter() {
  if (APERCU) return
  sortie = true
  arreter()
  try { await (await import('./firebase')).deconnecter() } catch (e) { sortie = false; throw e }
  try { sessionStorage.clear() } catch { /* sans importance */ }
  location.replace(location.pathname)
}

export const nouvelId = (p: string) => p + Math.random().toString(36).slice(2, 10)
