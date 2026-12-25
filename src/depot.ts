/** Où vivent les données. L'interface suit Firestore : écouter, puis écrire par lots. */
import type { Donnees, Ecriture } from './types'

export interface Depot {
  /** Appelle « surDonnees » au départ. Avec Firestore, aussi à chaque changement venu d'un autre téléphone. */
  ecouter(surDonnees: (d: Donnees) => void): void
  ecrire(lot: Ecriture[], apres: Donnees): Promise<void>
}

export function appliquer(d: Donnees, lot: Ecriture[]): Donnees {
  const r: Donnees = { ...d }
  for (const e of lot) {
    const col = { ...r[e.col] } as Record<string, unknown>
    if (e.doc) col[e.id] = e.doc
    else delete col[e.id]
    r[e.col] = col as never
  }
  return r
}

const CLE = 'chef-equipe:donnees:v1'

/** Garde tout dans ce navigateur. Sert tant que Firebase n'est pas branché. */
export class DepotLocal implements Depot {
  constructor(private depart: () => Donnees) {}
  ecouter(surDonnees: (d: Donnees) => void) {
    let lu: Donnees | null = null
    try { lu = JSON.parse(localStorage.getItem(CLE) ?? 'null') } catch { /* stockage refusé ou abîmé : on repart des exemples */ }
    surDonnees(lu?.missions ? lu : this.depart())
  }
  async ecrire(_lot: Ecriture[], apres: Donnees) {
    try { localStorage.setItem(CLE, JSON.stringify(apres)) } catch { /* l'essai continue en mémoire */ }
  }
}
