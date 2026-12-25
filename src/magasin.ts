import { useEffect, useState, useSyncExternalStore } from 'react'
import { deMinutes, minutes, versJour } from './dates'
import { appliquer, DepotLocal, type Depot } from './depot'
import { exemples, HEURE_EXEMPLE } from './exemples'
import { completerForfaits } from './regles'
import type { Donnees, Ecriture, Mission } from './types'

/** Vrai tant qu'aucune base n'est branchée : données inventées, heure de départ fixe. */
export const EXEMPLE = true

const ouvertA = Date.now()
export function maintenant(): number {
  if (!EXEMPLE) return Date.now()
  const d = new Date(ouvertA)
  d.setHours(0, minutes(HEURE_EXEMPLE), 0, 0)
  return d.getTime() + Date.now() - ouvertA
}
export const aujourdhui = () => versJour(new Date(maintenant()))
export const heureExemple = deMinutes(minutes(HEURE_EXEMPLE))

const depot: Depot = new DepotLocal(() => exemples(aujourdhui()))
let donnees: Donnees = { membres: {}, clients: {}, forfaits: {}, missions: {} }
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach(f => f())

export function ecrire(lot: Ecriture[]) {
  if (!lot.length) return
  donnees = appliquer(donnees, lot)
  prevenir()
  void depot.ecrire(lot, donnees)
}
export const ecrireMission = (m: Mission) => ecrire([{ col: 'missions', id: m.id, doc: m }])
export const lire = () => donnees

export function demarrer() {
  depot.ecouter(d => { donnees = d; prevenir(); ecrire(completerForfaits(donnees, maintenant())) })
}
export function reprendreExemples() {
  donnees = exemples(aujourdhui())
  prevenir()
  void depot.ecrire([], donnees)
}

export const useDonnees = () => useSyncExternalStore(f => { abonnes.add(f); return () => abonnes.delete(f) }, lire)

/** L'heure courante, relue chaque demi-minute pour faire apparaître les retards. */
export function useHeure() {
  const [t, regler] = useState(maintenant)
  useEffect(() => { const i = setInterval(() => regler(maintenant()), 30000); return () => clearInterval(i) }, [])
  return t
}

export const nouvelId = (p: string) => p + Math.random().toString(36).slice(2, 10)
