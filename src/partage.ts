/**
 * Ce que la cheffe partage avec un membre, et ce que le membre lui renvoie. Fonctions pures.
 *
 * Un membre ne lit jamais les missions de la cheffe. L'application de la cheffe écrit pour lui des copies réduites :
 * - « partages » : une mission vue par une personne, sans adresse tant qu'elle n'est pas confirmée ;
 * - « secrets » : les codes, lisibles seulement à partir de la veille ;
 * - « profils » : ses disponibilités.
 * Le membre répond par des « signaux », que l'application de la cheffe applique au planning puis efface.
 */
import { deJour, plusJours, versHeure, versJour } from './dates'
import * as R from './regles'
import type { Absence, Donnees, Ecriture, Heure, Jour, Mission, Tache } from './types'

export type EtatPartage = 'demande' | 'accepte' | 'prise' | 'confirmee' | 'encours' | 'terminee' | 'validee' | 'annulee'

export interface Partage {
  id: string; compte: string; missionId: string
  date: Jour; debut: Heure; fin: Heure; ville: string; taches: Tache[]
  etat: EtatPartage
  aReconfirmer?: boolean
  // Seulement pour une personne confirmée :
  /** Un code ou une clé attend dans « secrets ». */
  codes?: boolean
  client?: string; adresse?: string; consignes?: string; avec?: string; correction?: string; probleme?: string
}
export interface Secret { id: string; compte: string; acces: string; cles: string; /** Lisible à partir de cet instant. */ de: number }
export interface Profil { id: string; compte: string; nom: string; cheffe: string; jours: number[]; de: Heure; a: Heure; absences: Absence[] }

export type TypeSignal = 'accepte' | 'refuse' | 'desiste' | 'commence' | 'taches' | 'termine' | 'probleme' | 'absence' | 'absence_retiree' | 'dispo'
export interface Signal {
  id: string; compte: string; type: TypeSignal; a: number
  missionId?: string; texte?: string; faites?: string[]; heure?: Heure
  du?: Jour; au?: Jour; jours?: number[]; de?: Heure; jusqua?: Heure
}

/** Le lien entre un compte Google et une fiche membre, créé en ouvrant une invitation. */
export interface Lien { id: string; espace: string; compte: string; membreId: string; code: string; nom: string; email: string; a: number }
export interface Invitation { id: string; espace: string; membreId: string; nom: string; cheffe: string; expire: number; utilisePar: string | null }

/** membre → compte Google de la personne qui a accepté l'invitation. */
export type Liens = Record<string, string>
export interface Vues { partages: Record<string, Partage>; secrets: Record<string, Secret>; profils: Record<string, Profil> }

/** Une personne invitée deux fois garde son lien le plus récent. */
export const liensActifs = (l: Lien[]): Liens => Object.fromEntries([...l].sort((a, b) => a.a - b.a).map(x => [x.membreId, x.compte]))

const JOURS_PASSES = 7
export const idPartage = (missionId: string, compte: string) => `${missionId}_${compte}`

const sansVide = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T

function vueDe(d: Donnees, m: Mission, membreId: string, compte: string): Partage | null {
  const c = R.clientDe(d, m), confirme = m.affectes.includes(membreId), demande = m.demandes.find(x => x.membreId === membreId)
  const etat: EtatPartage | null = m.etape === 'annulee' ? (confirme ? 'annulee' : null)
    : confirme ? (m.etape === 'ouverte' ? 'confirmee' : m.etape)
    : !demande || demande.reponse === 'refuse' ? null
    : demande.reponse === 'attente' ? 'demande' : demande.reponse
  if (!etat) return null
  const base: Partage = {
    id: idPartage(m.id, compte), compte, missionId: m.id, date: m.date, debut: m.debut, fin: m.fin,
    ville: c.ville || 'Ville à préciser', taches: m.taches, etat, aReconfirmer: demande?.aReconfirmer && etat === 'demande' ? true : undefined,
  }
  return sansVide(confirme ? {
    ...base, codes: (etat === 'confirmee' || etat === 'encours' || etat === 'terminee') && !!(c.acces || c.cles) || undefined, client: c.nom, adresse: [c.adresse, c.ville].filter(Boolean).join(', '),
    consignes: [c.consignes, m.note].filter(Boolean).join('\n'), correction: m.correction, probleme: m.probleme,
    avec: m.affectes.filter(x => x !== membreId).map(x => x === R.MOI ? "votre chef·fe d'équipe" : R.nomDe(d, x)).join(', '),
  } : base)
}

/** Les codes se lisent à partir de minuit, la veille de la mission. */
export const codesDes = (date: Jour) => { const d = deJour(plusJours(date, -1)); d.setHours(0, 0, 0, 0); return d.getTime() }

/** Tout ce que les membres reliés doivent voir maintenant. Ce qui n'y est pas doit être effacé. */
export function vuesPour(d: Donnees, liens: Liens, cheffe: string, t: number): Vues {
  const r: Vues = { partages: {}, secrets: {}, profils: {} }
  const depuis = plusJours(versJour(new Date(t)), -JOURS_PASSES)
  for (const [membreId, compte] of Object.entries(liens)) {
    const x = d.membres[membreId]
    if (!x) continue
    r.profils[compte] = { id: compte, compte, nom: x.nom, cheffe, jours: x.jours, de: x.de, a: x.a, absences: x.absences.map(sansVide) }
    for (const m of Object.values(d.missions)) {
      if (m.date < depuis) continue
      const v = vueDe(d, m, membreId, compte)
      if (!v) continue
      r.partages[v.id] = v
      const c = R.clientDe(d, m)
      if (v.codes) r.secrets[v.id] = { id: v.id, compte, acces: c.acces, cles: c.cles, de: codesDes(m.date) }
    }
  }
  return r
}

/** Texte identique pour deux objets égaux, quel que soit l'ordre des clés. */
export const empreinte = (v: unknown): string => JSON.stringify(v, (_, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x)

// ——— Du membre vers la cheffe ———

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/, JOUR = /^\d{4}-\d\d-\d\d$/
/** Un signal vient d'un autre téléphone : on vérifie sa forme avant de le laisser toucher au planning. */
const valide = (s: Signal) => [s.heure, s.de, s.jusqua].every(h => h === undefined || HEURE.test(h))
  && [s.du, s.au].every(j => j === undefined || JOUR.test(j))
  && (s.jours ?? []).every(j => Number.isInteger(j) && j >= 0 && j <= 6)

/** Ce que l'application de la cheffe affiche quand un signal arrive. */
export function annonce(d: Donnees, membreId: string, s: Signal): string {
  const nom = R.nomDe(d, membreId)
  return { accepte: `${nom} accepte`, refuse: `${nom} ne peut pas`, desiste: `${nom} ne peut plus venir`, commence: `${nom} a commencé`, taches: '',
    termine: `${nom} a terminé`, probleme: `${nom} signale un problème`, absence: `${nom} a noté une absence`, absence_retiree: `${nom} a retiré une absence`,
    dispo: `${nom} a changé ses disponibilités` }[s.type]
}

/** Applique un signal au planning. Un signal périmé (demande retirée, mission déjà prise…) ne change rien. */
export function appliquerSignal(d: Donnees, membreId: string, s: Signal, t: number): Ecriture[] {
  const x = d.membres[membreId], a = Math.min(s.a, t)
  if (!x || !valide(s)) return []
  if (s.type === 'absence') return s.du && s.au && s.du <= s.au ? R.poserAbsence(d, membreId, s.du, s.au, s.texte ?? '', a) : []
  if (s.type === 'absence_retiree') return [{ col: 'membres', id: x.id, doc: { ...x, absences: x.absences.filter(b => b.du !== s.du || b.au !== s.au) } }]
  if (s.type === 'dispo') return s.jours && s.de && s.jusqua && s.de < s.jusqua ? [{ col: 'membres', id: x.id, doc: { ...x, jours: s.jours, de: s.de, a: s.jusqua } }] : []

  const m = s.missionId ? d.missions[s.missionId] : undefined
  if (!m) return []
  const n = pourMission(d, m, membreId, s, a)
  return n ? [{ col: 'missions', id: m.id, doc: n }] : []
}

function pourMission(d: Donnees, m: Mission, id: string, s: Signal, a: number): Mission | null {
  const demande = m.demandes.find(x => x.membreId === id)
  if (s.type === 'accepte') return m.etape === 'ouverte' && demande?.reponse === 'attente' ? R.repondre(d, m, id, true, a) : null
  if (s.type === 'refuse') return demande?.reponse === 'attente' || demande?.reponse === 'accepte' ? R.repondre(d, m, id, false, a) : null
  if (!m.affectes.includes(id) || (m.etape !== 'ouverte' && m.etape !== 'encours')) return null
  const cocher = (y: Mission): Mission => s.faites ? { ...y, taches: y.taches.map(k => ({ ...k, faite: s.faites!.includes(k.nom) })) } : y
  switch (s.type) {
    case 'desiste': return R.liberer(d, cocher(m), id, s.texte || 'ne peut plus venir', a)
    case 'commence': return m.etape === 'ouverte' ? R.commencer(m, a) : null
    case 'taches': return cocher(m)
    case 'termine': return R.terminer(cocher(m), s.heure ?? versHeure(new Date(a)), a)
    case 'probleme': return R.signalerProbleme(d, m, id, s.texte || 'Problème sur place', a)
  }
  return null
}

/** Ce que le membre voit tout de suite, avant que la cheffe ait reçu son signal. */
export function avecSignaux(p: Partage, signaux: Signal[]): Partage & { envoi?: boolean; parti?: boolean } {
  return signaux.filter(s => s.missionId === p.missionId).sort((a, b) => a.a - b.a).reduce<Partage & { envoi?: boolean; parti?: boolean }>((r, s) => {
    const taches = s.faites ? r.taches.map(k => ({ ...k, faite: s.faites!.includes(k.nom) })) : r.taches
    switch (s.type) {
      case 'accepte': return r.etat === 'demande' ? { ...r, etat: 'accepte', envoi: true } : r
      case 'refuse': case 'desiste': return { ...r, parti: true }
      case 'commence': return r.etat === 'confirmee' ? { ...r, etat: 'encours', envoi: true } : r
      case 'taches': return { ...r, taches }
      case 'termine': return { ...r, taches, etat: 'terminee', envoi: true }
      case 'probleme': return { ...r, probleme: s.texte, envoi: true }
    }
    return r
  }, p)
}
