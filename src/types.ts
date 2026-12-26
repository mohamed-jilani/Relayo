export type Jour = string // « 2026-12-25 »
export type Heure = string // « 09:30 »

export interface Absence { du: Jour; au: Jour; motif?: string }

export interface Membre {
  id: string
  nom: string
  tel: string
  equipe: string
  jours: number[] // 0 = dimanche … 6 = samedi
  de: Heure
  a: Heure
  absences: Absence[]
}

export interface Client {
  id: string
  nom: string
  tel: string
  adresse: string
  ville: string
  acces: string // codes de porte
  cles: string
  consignes: string
  taches: string[]
}

export interface Forfait {
  id: string
  clientId: string
  jours: number[]
  debut: Heure
  fin: Heure
  besoin: number
  habituels: string[]
  taches: string[]
  depuis: Jour
  jusquau?: Jour
}

export type Reponse = 'attente' | 'accepte' | 'refuse' | 'prise'
export interface Demande { membreId: string; reponse: Reponse; envoyeeA: number; aReconfirmer?: boolean }
export interface Tache { nom: string; faite: boolean }
export interface Evenement { a: number; texte: string }

export type Etape = 'ouverte' | 'encours' | 'terminee' | 'validee' | 'annulee'

export interface Mission {
  id: string
  clientId: string
  forfaitId?: string
  /** Passage de forfait modifié à la main : une mise à jour du forfait ne l'écrase pas. */
  exception?: boolean
  date: Jour
  debut: Heure
  fin: Heure
  besoin: number
  taches: Tache[]
  note: string
  etape: Etape
  affectes: string[]
  demandes: Demande[]
  debutReel?: Heure
  finReelle?: Heure
  correction?: string
  /** Signalé par un membre pendant la mission, jusqu'à ce que la cheffe le règle. */
  probleme?: string
  histoire: Evenement[]
}

export interface Donnees {
  membres: Record<string, Membre>
  clients: Record<string, Client>
  forfaits: Record<string, Forfait>
  missions: Record<string, Mission>
}

export type Collection = keyof Donnees
/** Une écriture. « doc: null » supprime. Même forme qu'un lot Firestore. */
export type Ecriture = { [C in Collection]: { col: C; id: string; doc: Donnees[C][string] | null } }[Collection]
