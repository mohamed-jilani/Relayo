/** Où vivent les données : dans ce navigateur pour les exemples, dans Firestore pour un compte. */
import type { Donnees, Ecriture } from './types'

export interface Depot {
  /**
   * Donne les données au départ, puis à chaque changement. Rend une fonction pour arrêter.
   * « aJour » est faux tant que Firestore ne montre que sa copie locale, peut-être ancienne.
   */
  ecouter(surDonnees: (d: Donnees, aJour: boolean) => void, surErreur: (e: unknown) => void): () => void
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

export class DepotLocal implements Depot {
  constructor(private depart: () => Donnees) {}
  ecouter(surDonnees: (d: Donnees, aJour: boolean) => void) {
    let lu: Donnees | null = null
    try { lu = JSON.parse(localStorage.getItem(CLE) ?? 'null') } catch { /* stockage refusé ou abîmé : on repart des exemples */ }
    surDonnees(lu?.missions ? lu : this.depart(), true)
    return () => {}
  }
  async ecrire(_lot: Ecriture[], apres: Donnees) {
    try { localStorage.setItem(CLE, JSON.stringify(apres)) } catch { /* l'essai continue en mémoire */ }
  }
}
