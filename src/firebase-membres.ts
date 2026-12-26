/** Les échanges entre un chef d'équipe et ses membres, dans Firestore. */
import {
  collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, runTransaction, setDoc, where, writeBatch,
  type DocumentReference, type Unsubscribe,
} from 'firebase/firestore'
import { appliquer } from './depot'
import { base, type Compte } from './firebase'
import {
  annonce, appliquerSignal, empreinte, liensActifs, vuesPour,
  type Invitation, type Lien, type Partage, type Profil, type Secret, type Signal, type Vues,
} from './partage'
import type { Donnees, Ecriture, Membre, Mission } from './types'

const SEPT_JOURS = 7 * 864e5
const PAR_LOT = 400
const espace = (uid: string, col: string) => collection(base, 'espaces', uid, col)

// ——— Invitations ———

const LETTRES = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from(crypto.getRandomValues(new Uint32Array(24)), n => LETTRES[n % LETTRES.length]).join('')

export async function creerInvitation(c: Compte, m: Membre): Promise<string> {
  const id = code()
  const i: Invitation = { id, espace: c.uid, membreId: m.id, nom: m.nom, cheffe: c.nom || c.email, expire: Date.now() + SEPT_JOURS, utilisePar: null }
  await setDoc(doc(base, 'invitations', id), i)
  return id
}

export async function lireInvitation(id: string): Promise<Invitation | null> {
  const s = await getDoc(doc(base, 'invitations', id))
  return s.exists() ? s.data() as Invitation : null
}

/** Marque l'invitation comme utilisée et crée le lien d'un seul coup : les règles exigent les deux. */
export async function rejoindre(c: Compte, i: Invitation) {
  const lot = writeBatch(base), id = `${i.espace}_${c.uid}`
  lot.update(doc(base, 'invitations', i.id), { utilisePar: c.uid })
  lot.set(doc(base, 'liens', id), { id, espace: i.espace, compte: c.uid, membreId: i.membreId, code: i.id, nom: c.nom, email: c.email, a: Date.now() } satisfies Lien)
  await lot.commit()
}

export const mesLiens = async (uid: string) => (await getDocs(query(collection(base, 'liens'), where('compte', '==', uid)))).docs.map(x => x.data() as Lien)
export const couperLien = (id: string) => deleteDoc(doc(base, 'liens', id))

// ——— Côté chef d'équipe ———

interface Prises {
  uid: string; cheffe: string
  lire: () => { d: Donnees; aJour: boolean; t: number }
  /** Le lot est déjà enregistré : il reste à le montrer. */
  integrer: (lot: Ecriture[]) => void
  liens: (l: Lien[]) => void
  annoncer: (texte: string) => void
}

const COPIES = ['partages', 'secrets', 'profils'] as const

/** Applique les réponses des membres au planning, puis tient à jour les copies qu'ils peuvent lire. */
export class Relais {
  private liens: Lien[] = []
  private signaux: Signal[] = []
  private copies: Vues = { partages: {}, secrets: {}, profils: {} }
  private frais = new Set<string>()
  private arrets: Unsubscribe[]
  private occupe = false
  private encore = false
  private range = false
  private fini = false
  private attente?: ReturnType<typeof setTimeout>

  constructor(private p: Prises) {
    const ecouter = (nom: string, q: Parameters<typeof getDocs>[0], recevoir: (l: unknown[]) => void) =>
      onSnapshot(q, { includeMetadataChanges: true }, s => {
        recevoir(s.docs.map(x => x.data()))
        if (s.metadata.fromCache) this.frais.delete(nom); else this.frais.add(nom)
        this.reveiller()
      }, e => console.warn('Espace membre indisponible', nom, e))
    this.arrets = [
      ecouter('liens', query(collection(base, 'liens'), where('espace', '==', p.uid)), l => { this.liens = l as Lien[]; p.liens(this.liens) }),
      ecouter('signaux', espace(p.uid, 'signaux'), l => { this.signaux = (l as Signal[]).sort((a, b) => a.a - b.a) }),
      ...COPIES.map(n => ecouter(n, espace(p.uid, n), l => { this.copies[n] = Object.fromEntries((l as { id: string }[]).map(x => [x.id, x])) as never })),
    ]
  }

  arreter() { this.fini = true; clearTimeout(this.attente); this.arrets.forEach(f => f()) }

  /** Regroupe les changements proches en un seul passage. */
  reveiller() { clearTimeout(this.attente); if (!this.fini) this.attente = setTimeout(() => void this.passer(), 150) }

  private async passer() {
    if (this.occupe) { this.encore = true; return }
    // Jamais à partir d'une copie locale ancienne : on effacerait ce qui a été fait sur un autre téléphone.
    if (!this.p.lire().aJour || this.frais.size < 5) return
    this.occupe = true
    try {
      if (!this.range) { this.range = true; await this.ranger() }
      for (const s of [...this.signaux]) if (!this.fini) await this.traiter(s)
      if (!this.fini) await this.publier()
    } catch (e) { console.warn('Échange avec les membres remis à plus tard', e) }
    this.occupe = false
    if (this.encore) { this.encore = false; this.reveiller() }
  }

  /** Une fois par ouverture : enlève les liens des personnes retirées de l'équipe et les liens remplacés. */
  private async ranger() {
    const { d } = this.p.lire(), actifs = liensActifs(this.liens)
    for (const l of this.liens) if (!d.membres[l.membreId] || actifs[l.membreId] !== l.compte) await couperLien(l.id)
  }

  /** Dans une transaction : deux téléphones ouverts n'appliquent jamais deux fois la même réponse. */
  private async traiter(s: Signal) {
    const { uid, lire, integrer, annoncer } = this.p
    const refS = doc(base, 'espaces', uid, 'signaux', s.id), membreId = this.liens.find(l => l.compte === s.compte)?.membreId
    const fait = await runTransaction(base, async tr => {
      const vu = await tr.get(refS)
      if (!vu.exists()) return null
      const signal = vu.data() as Signal, { d, t } = lire()
      if (!membreId) { tr.delete(refS); return null }
      const m = signal.missionId ? await tr.get(doc(base, 'espaces', uid, 'missions', signal.missionId)) : null
      const x = await tr.get(doc(base, 'espaces', uid, 'membres', membreId))
      const frais = appliquer(d, [
        ...(m ? [{ col: 'missions' as const, id: signal.missionId!, doc: m.exists() ? m.data() as Mission : null }] : []),
        { col: 'membres' as const, id: membreId, doc: x.exists() ? x.data() as Membre : null },
      ])
      const lot = appliquerSignal(frais, membreId, signal, t)
      for (const e of lot) {
        const r = doc(base, 'espaces', uid, e.col, e.id)
        if (e.doc) tr.set(r, e.doc); else tr.delete(r)
      }
      // Les copies partent avec le changement : le membre ne voit jamais un état intermédiaire.
      for (const [r, v] of this.ecarts(appliquer(frais, lot), t).slice(0, PAR_LOT - lot.length)) if (v) tr.set(r, v); else tr.delete(r)
      tr.delete(refS)
      return { lot, texte: lot.length ? annonce(frais, membreId, signal) : '' }
    })
    if (!fait) return
    integrer(fait.lot)
    if (fait.texte) annoncer(fait.texte)
  }

  private ecarts(d: Donnees, t: number): [DocumentReference, object | null][] {
    const voulu = vuesPour(d, liensActifs(this.liens), this.p.cheffe, t), r: [DocumentReference, object | null][] = []
    for (const n of COPIES) {
      const la: Record<string, object> = this.copies[n], v: Record<string, object> = voulu[n]
      for (const id of Object.keys(la)) if (!v[id]) r.push([doc(base, 'espaces', this.p.uid, n, id), null])
      for (const [id, x] of Object.entries(v)) if (!la[id] || empreinte(la[id]) !== empreinte(x)) r.push([doc(base, 'espaces', this.p.uid, n, id), x])
    }
    return r
  }

  private async publier() {
    const { d, t } = this.p.lire(), l = this.ecarts(d, t)
    for (let i = 0; i < l.length; i += PAR_LOT) {
      const lot = writeBatch(base)
      for (const [r, v] of l.slice(i, i + PAR_LOT)) if (v) lot.set(r, v); else lot.delete(r)
      await lot.commit()
    }
  }
}

// ——— Côté membre ———

export interface EquipeRecue { profil: Profil | null; partages: Partage[]; signaux: Signal[]; /** Vrai si le lien a été coupé. */ ferme?: boolean }

export function suivreEquipe(chef: string, uid: string, recevoir: (e: EquipeRecue) => void): Unsubscribe {
  const e: Partial<EquipeRecue> = {}
  const envoyer = () => { if (e.profil !== undefined && e.partages && e.signaux) recevoir({ ...e } as EquipeRecue) }
  const erreur = (x: { code?: string }) => {
    console.warn('Équipe inaccessible', x)
    if (x.code === 'permission-denied') recevoir({ profil: null, partages: [], signaux: [], ferme: true })
  }
  const miens = (col: string) => query(espace(chef, col), where('compte', '==', uid))
  const a = [
    onSnapshot(doc(base, 'espaces', chef, 'profils', uid), s => { e.profil = s.exists() ? s.data() as Profil : null; envoyer() }, erreur),
    onSnapshot(miens('partages'), s => { e.partages = s.docs.map(x => x.data() as Partage); envoyer() }, erreur),
    onSnapshot(miens('signaux'), s => { e.signaux = s.docs.map(x => x.data() as Signal); envoyer() }, erreur),
  ]
  return () => a.forEach(f => f())
}

/** Sans réseau, le signal attend dans le téléphone et part au retour. */
export const envoyerSignal = (chef: string, s: Signal) => setDoc(doc(base, 'espaces', chef, 'signaux', s.id), s)

export const lireCodes = async (chef: string, id: string): Promise<Secret | null> => {
  const s = await getDoc(doc(base, 'espaces', chef, 'secrets', id))
  return s.exists() ? s.data() as Secret : null
}
