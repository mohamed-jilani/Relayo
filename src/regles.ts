/** Les règles du métier. Fonctions pures : aucune écriture, aucune horloge, donc faciles à tester. */
import { HORIZON_FORFAIT, REPONSE_AUTRE_JOUR_MIN, REPONSE_JOUR_MEME_MIN, RETARD_MIN } from './config'
import { duree, heureFr, jourSemaine, minutes, plusJours, versHeure, versJour } from './dates'
import type { Client, Demande, Donnees, Ecriture, Forfait, Heure, Jour, Membre, Mission } from './types'

/** La personne connectée peut prendre une mission elle-même. */
export const MOI = 'moi'

export const nomDe = (d: Donnees, id: string) => id === MOI ? 'Moi' : d.membres[id]?.nom ?? 'Ancien membre'
export const clientDe = (d: Donnees, m: { clientId: string }): Client =>
  d.clients[m.clientId] ?? { id: m.clientId, nom: 'Client supprimé', tel: '', adresse: '', ville: '', acces: '', cles: '', consignes: '', taches: [] }

const jour = (t: number) => versJour(new Date(t))
const minuteDe = (t: number) => minutes(versHeure(new Date(t)))
const note = (m: Mission, a: number, texte: string): Mission => ({ ...m, histoire: [...m.histoire, { a, texte }] })
const actives = (m: Mission) => m.demandes.filter(x => x.reponse === 'attente' || x.reponse === 'accepte')
export const manque = (m: Mission) => Math.max(0, m.besoin - m.affectes.length)
export const parHeure = (a: Mission, b: Mission) => (a.date + a.debut).localeCompare(b.date + b.debut)

// ——— État affiché ———

export type Etat = 'a_affecter' | 'proposee' | 'confirmee' | 'retard' | 'encours' | 'a_valider' | 'validee' | 'annulee'
export const NOM_ETAT: Record<Etat, string> = {
  a_affecter: 'À affecter', proposee: 'Proposée', confirmee: 'Confirmée', retard: 'Pas commencée',
  encours: 'En cours', a_valider: 'À valider', validee: 'Validée', annulee: 'Annulée',
}

export function etat(m: Mission, t: number): Etat {
  if (m.etape === 'terminee') return 'a_valider'
  if (m.etape !== 'ouverte') return m.etape
  if (manque(m)) return actives(m).length ? 'proposee' : 'a_affecter'
  const auj = jour(t)
  return m.date < auj || (m.date === auj && minuteDe(t) >= minutes(m.debut) + RETARD_MIN) ? 'retard' : 'confirmee'
}

// ——— Disponibilités ———

export const absentLe = (x: Membre, j: Jour) => x.absences.some(a => a.du <= j && j <= a.au)
const occupe = (m: Mission) => m.etape === 'ouverte' || m.etape === 'encours'
export const seChevauchent = (a: { date: Jour; debut: Heure; fin: Heure }, b: typeof a) =>
  a.date === b.date && a.debut < b.fin && b.debut < a.fin

export interface Dispo { membreId: string; libre: boolean; raison: string; passages: number }

export function dispo(d: Donnees, membreId: string, m: Mission): Dispo {
  const passages = Object.values(d.missions).filter(x =>
    x.clientId === m.clientId && x.affectes.includes(membreId) && (x.etape === 'validee' || x.etape === 'terminee')).length
  const non = (raison: string) => ({ membreId, libre: false, raison, passages })
  const x = d.membres[membreId]
  if (x) {
    if (absentLe(x, m.date)) return non('En congé ce jour')
    if (!x.jours.includes(jourSemaine(m.date))) return non('Ne travaille pas ce jour')
  }
  const autre = Object.values(d.missions).find(o =>
    o.id !== m.id && occupe(o) && o.affectes.includes(membreId) && seChevauchent(o, m))
  if (autre) return non(`Déjà en mission de ${heureFr(autre.debut)} à ${heureFr(autre.fin)}`)
  if (x && (m.debut < x.de || m.fin > x.a)) return non(`Disponible de ${heureFr(x.de)} à ${heureFr(x.a)}`)
  return { membreId, libre: true, raison: 'Libre', passages }
}

export const aRefuse = (m: Mission, id: string) => m.demandes.some(x => x.membreId === id && x.reponse === 'refuse')

/** Les personnes qu'on peut encore choisir : les libres d'abord, celles qui ont dit non en dernier, puis celles qui connaissent le client. */
export const candidats = (d: Donnees, m: Mission): Dispo[] =>
  Object.keys(d.membres)
    .filter(id => !m.affectes.includes(id) && !actives(m).some(o => o.membreId === id))
    .map(id => dispo(d, id, m))
    .sort((a, b) => Number(b.libre) - Number(a.libre) || Number(aRefuse(m, a.membreId)) - Number(aRefuse(m, b.membreId)) || b.passages - a.passages || nomDe(d, a.membreId).localeCompare(nomDe(d, b.membreId)))

// ——— Le parcours d'une mission ———

/** Si toutes les réponses positives rentrent, on confirme sans demander. Sinon la cheffe choisit. */
function regler(d: Donnees, m: Mission, t: number): Mission {
  const act = actives(m)
  if (act.length > manque(m)) return m
  return act.filter(x => x.reponse === 'accepte').reduce((r, x) => retenir(d, r, x.membreId, t), m)
}

export function proposer(d: Donnees, m: Mission, ids: string[], t: number): Mission {
  const nouvelles: Demande[] = ids.map(membreId => ({ membreId, reponse: 'attente', envoyeeA: t }))
  return note({ ...m, exception: !!m.forfaitId, demandes: [...m.demandes.filter(x => !ids.includes(x.membreId)), ...nouvelles] }, t,
    `Proposée à ${ids.map(i => nomDe(d, i)).join(', ')}`)
}

export function repondre(d: Donnees, m: Mission, id: string, oui: boolean, t: number): Mission {
  const demandes = m.demandes.map((x): Demande => x.membreId === id ? { ...x, reponse: oui ? 'accepte' : 'refuse' } : x)
  return regler(d, note({ ...m, demandes }, t, `${nomDe(d, id)} ${oui ? 'accepte' : 'ne peut pas'}`), t)
}

export const relancer = (d: Donnees, m: Mission, id: string, t: number): Mission =>
  note({ ...m, demandes: m.demandes.map(x => x.membreId === id ? { ...x, envoyeeA: t } : x) }, t, `Relance de ${nomDe(d, id)}`)

export const retirerDemande = (d: Donnees, m: Mission, id: string, t: number): Mission =>
  regler(d, note({ ...m, demandes: m.demandes.filter(x => x.membreId !== id) }, t, `Demande à ${nomDe(d, id)} retirée`), t)

export function retenir(d: Donnees, m: Mission, id: string, t: number): Mission {
  if (m.affectes.includes(id) || !manque(m)) return m
  const r = { ...m, exception: !!m.forfaitId, affectes: [...m.affectes, id], demandes: m.demandes.filter(x => x.membreId !== id) }
  if (!manque(r)) r.demandes = r.demandes.map(x => x.reponse === 'refuse' ? x : { ...x, reponse: 'prise' })
  return note(r, t, `${nomDe(d, id)} ${id === MOI ? 'prends' : 'est sur'} la mission`.replace('Moi prends', 'Je prends'))
}

/** Libère la place. La mission garde ses tâches cochées, ses consignes et son historique. */
export function liberer(d: Donnees, m: Mission, id: string, motif: string, t: number): Mission {
  return note({
    ...m, exception: !!m.forfaitId, affectes: m.affectes.filter(x => x !== id), etape: 'ouverte', debutReel: undefined, correction: undefined,
    demandes: [...m.demandes.filter(x => x.membreId !== id && x.reponse !== 'prise'), { membreId: id, reponse: 'refuse', envoyeeA: t }],
  }, t, `${nomDe(d, id)} remplacé·e : ${motif}`)
}

export const commencer = (m: Mission, t: number): Mission =>
  note({ ...m, etape: 'encours', debutReel: versHeure(new Date(t)) }, t, 'Mission commencée')

export const terminer = (m: Mission, fin: Heure, t: number): Mission =>
  note({ ...m, etape: 'terminee', finReelle: fin, correction: undefined }, t, `Mission terminée à ${heureFr(fin)}`)

export const valider = (m: Mission, t: number): Mission => note({ ...m, etape: 'validee' }, t, 'Mission validée')

export const demanderCorrection = (m: Mission, texte: string, t: number): Mission =>
  note({ ...m, etape: 'encours', correction: texte }, t, `Correction demandée : ${texte}`)

export const signalerProbleme = (d: Donnees, m: Mission, id: string, texte: string, t: number): Mission =>
  note({ ...m, probleme: texte }, t, `${nomDe(d, id)} signale : ${texte}`)

export const reglerProbleme = (m: Mission, t: number): Mission => note({ ...m, probleme: undefined }, t, 'Problème réglé')

export const annuler = (m: Mission, motif: string, t: number): Mission =>
  note({ ...m, etape: 'annulee', demandes: [] }, t, `Annulée${motif ? ' : ' + motif : ''}`)

export type Saisie = Pick<Mission, 'clientId' | 'date' | 'debut' | 'fin' | 'besoin' | 'note'> & { taches: string[] }

/** Une nouvelle date ou heure oblige chaque personne à confirmer de nouveau. */
export function modifier(m: Mission, s: Saisie, t: number): Mission {
  const deplacee = s.date !== m.date || s.debut !== m.debut || s.fin !== m.fin
  const r: Mission = {
    ...m, ...s, besoin: Math.max(s.besoin, 1), exception: m.forfaitId ? true : m.exception,
    taches: s.taches.map(nom => ({ nom, faite: m.taches.some(x => x.nom === nom && x.faite) })),
  }
  if (!deplacee || m.etape !== 'ouverte') return note(r, t, 'Fiche modifiée')
  const aPrevenir = m.affectes.filter(x => x !== MOI)
  r.affectes = m.affectes.filter(x => x === MOI)
  r.demandes = [
    ...aPrevenir.map((membreId): Demande => ({ membreId, reponse: 'attente', envoyeeA: t, aReconfirmer: true })),
    // Un refus ou un « déjà pris » portait sur l'ancien horaire : on l'oublie.
    ...m.demandes.filter(x => x.reponse === 'attente' || x.reponse === 'accepte')
      .map((x): Demande => ({ ...x, reponse: 'attente', envoyeeA: t, aReconfirmer: true })),
  ]
  return note(r, t, aPrevenir.length ? 'Date ou heure changée, à confirmer de nouveau' : 'Date ou heure changée')
}

// ——— Forfaits ———

export const idPassage = (f: Forfait, j: Jour) => `${f.id}-${j}`

export function passagesManquants(d: Donnees, f: Forfait, auj: Jour, t: number): Mission[] {
  const r: Mission[] = []
  for (let i = 0; i <= HORIZON_FORFAIT; i++) {
    const date = plusJours(auj, i)
    if (date < f.depuis || (f.jusquau && date > f.jusquau) || !f.jours.includes(jourSemaine(date))) continue
    const id = idPassage(f, date)
    // Un passage dont l'heure est déjà passée aujourd'hui n'a plus à être créé.
    if (d.missions[id] || (date === auj && minutes(f.debut) < minuteDe(t))) continue
    const m: Mission = {
      id, clientId: f.clientId, forfaitId: f.id, date, debut: f.debut, fin: f.fin, besoin: f.besoin,
      taches: f.taches.map(nom => ({ nom, faite: false })), note: '', etape: 'ouverte', affectes: [], demandes: [],
      histoire: [{ a: t, texte: 'Créée par le forfait' }],
    }
    // La personne habituelle est confirmée d'office, sauf absence.
    m.affectes = f.habituels.filter(x => x === MOI || (d.membres[x] && !absentLe(d.membres[x], date))).slice(0, f.besoin)
    r.push(m)
  }
  return r
}

export const completerForfaits = (d: Donnees, t: number): Ecriture[] =>
  Object.values(d.forfaits).flatMap(f => passagesManquants(d, f, jour(t), t)).map(m => ({ col: 'missions', id: m.id, doc: m }))

/** Remplace les passages futurs non commencés. Le passé et les exceptions restent. */
export function enregistrerForfait(d: Donnees, f: Forfait, t: number): Ecriture[] {
  const auj = jour(t)
  const horsForfait = (m: Mission) => !!f.jusquau && m.date > f.jusquau
  const vieux = Object.values(d.missions).filter(m =>
    m.forfaitId === f.id && m.etape === 'ouverte' && (m.date > auj || (m.date === auj && minutes(m.debut) >= minuteDe(t))) && (!m.exception || horsForfait(m)))
  const missions = { ...d.missions }
  for (const m of vieux) delete missions[m.id]
  const neufs = passagesManquants({ ...d, missions }, f, auj, t)
  const gardes = new Set(neufs.map(m => m.id))
  return [
    { col: 'forfaits', id: f.id, doc: f },
    ...vieux.filter(m => !gardes.has(m.id)).map((m): Ecriture => ({ col: 'missions', id: m.id, doc: null })),
    ...neufs.map((m): Ecriture => ({ col: 'missions', id: m.id, doc: m })),
  ]
}

// ——— Absences ———

export const missionsTouchees = (d: Donnees, membreId: string, du: Jour, au: Jour) =>
  Object.values(d.missions).filter(m => m.etape === 'ouverte' && m.date >= du && m.date <= au &&
    (m.affectes.includes(membreId) || actives(m).some(x => x.membreId === membreId))).sort(parHeure)

export function poserAbsence(d: Donnees, membreId: string, du: Jour, au: Jour, motif: string, t: number): Ecriture[] {
  const x = d.membres[membreId]
  return [
    { col: 'membres', id: x.id, doc: { ...x, absences: [...x.absences, { du, au, motif }].sort((a, b) => a.du.localeCompare(b.du)) } },
    ...missionsTouchees(d, membreId, du, au).map((m): Ecriture => ({
      col: 'missions', id: m.id,
      doc: m.affectes.includes(membreId) ? liberer(d, m, membreId, 'absence', t) : repondre(d, m, membreId, false, t),
    })),
  ]
}

// ——— Ce qui demande une action ———

export interface Alerte { mission: Mission; urgent: boolean; titre: string; action: string; vers: 'mission' | 'choisir' }

export function alertes(d: Donnees, t: number): Alerte[] {
  const auj = jour(t), demain = plusJours(auj, 1), limite = plusJours(auj, 7), min = minuteDe(t)
  const r: Alerte[] = []
  for (const m of Object.values(d.missions)) {
    if (m.date > limite) continue
    const ajout = (urgent: boolean, titre: string, action: string, vers: Alerte['vers'] = 'mission') => r.push({ mission: m, urgent, titre, action, vers })
    if (m.probleme && m.etape !== 'validee' && m.etape !== 'annulee') { ajout(true, `Problème : ${m.probleme}`, 'Voir'); continue }
    const noms = m.affectes.map(x => nomDe(d, x)).join(' et ')
    switch (etat(m, t)) {
      case 'retard':
        ajout(true, m.date === auj ? `${noms} : pas commencé depuis ${duree(min - minutes(m.debut))}` : 'Mission passée, jamais commencée', 'Voir'); break
      case 'a_affecter': {
        const n = manque(m)
        ajout(m.date <= demain, m.affectes.length ? `Il manque ${n} personne${n > 1 ? 's' : ''}` : 'Personne sur cette mission', 'Choisir', 'choisir'); break
      }
      case 'proposee': {
        const oui = m.demandes.filter(x => x.reponse === 'accepte')
        if (oui.length) { ajout(m.date <= demain, `${oui.length} personne${oui.length > 1 ? 's acceptent' : ' accepte'} : à vous de choisir`, 'Choisir'); break }
        const delai = m.date <= auj ? REPONSE_JOUR_MEME_MIN : REPONSE_AUTRE_JOUR_MIN
        const muets = m.demandes.filter(x => x.reponse === 'attente' && t - x.envoyeeA >= delai * 60000)
        if (muets.length) ajout(m.date <= auj, `${muets.map(x => nomDe(d, x.membreId)).join(', ')} : pas de réponse`, 'Relancer')
        break
      }
      case 'encours':
        if (m.date < auj || min >= minutes(m.fin) + 30) ajout(false, `Devait finir à ${heureFr(m.fin)}`, 'Voir'); break
      case 'a_valider': ajout(false, 'Terminée, à valider', 'Vérifier'); break
    }
  }
  return r.sort((a, b) => Number(b.urgent) - Number(a.urgent) || parHeure(a.mission, b.mission))
}

// ——— Message à partager ———

/** Jamais de code ni d'emplacement de clé. L'adresse seulement si la personne est confirmée. */
export function messagePour(d: Donnees, m: Mission, membreId: string, dateTexte: string, lien = ''): string {
  const c = clientDe(d, m), confirme = m.affectes.includes(membreId)
  const lignes = [
    confirme ? 'Votre mission est confirmée.' : 'Êtes-vous disponible pour cette mission ?',
    `${dateTexte}, de ${heureFr(m.debut)} à ${heureFr(m.fin)}`,
    confirme ? `${c.nom}, ${[c.adresse, c.ville].filter(Boolean).join(', ')}` : c.ville,
    m.taches.length ? `Tâches : ${m.taches.map(x => x.nom).join(', ')}` : '',
    lien ? `${confirme ? 'Les détails' : 'Votre réponse'} dans l'application : ${lien}` : confirme ? '' : 'Répondez oui ou non, merci.',
  ]
  return lignes.filter(Boolean).join('\n')
}

/** « 06 39 98 00 01 » devient « 33639980001 », le format des liens WhatsApp. */
export const telInternational = (tel: string) => {
  const n = tel.replace(/[^\d+]/g, '')
  return n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.startsWith('0') ? '33' + n.slice(1) : n
}
