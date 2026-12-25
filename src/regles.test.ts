import { describe, expect, it } from 'vitest'
import * as R from './regles'
import type { Donnees, Ecriture, Forfait, Mission } from './types'

const t = new Date(2026, 11, 28, 10, 0).getTime() // un lundi
const AUJ = '2026-12-28'
const membre = (id: string, x = {}) => ({ id, nom: id, tel: '0639980001', equipe: 'A', jours: [1, 2, 3, 4, 5], de: '08:00', a: '19:00', absences: [], ...x })
const mission = (x: Partial<Mission> = {}): Mission => ({
  id: 'm', clientId: 'c', date: AUJ, debut: '14:00', fin: '16:00', besoin: 1, taches: [{ nom: 'Sols', faite: false }],
  note: '', etape: 'ouverte', affectes: [], demandes: [], histoire: [], ...x,
})
const base = (...ms: Mission[]): Donnees => ({
  membres: { ana: membre('ana'), bea: membre('bea'), cle: membre('cle') },
  clients: { c: { id: 'c', nom: 'Client', tel: '', adresse: '1 rue A', ville: 'Lyon', acces: 'CODE4821', cles: 'BOITE77', consignes: '', taches: [] } },
  forfaits: {}, missions: Object.fromEntries(ms.map(m => [m.id, m])),
})
const forfait: Forfait = { id: 'f', clientId: 'c', jours: [1, 3], debut: '14:00', fin: '16:00', besoin: 1, habituels: ['ana'], taches: ['Sols'], depuis: AUJ }
const appliquer = (d: Donnees, es: Ecriture[]): Donnees => {
  const r = structuredClone(d) as any
  for (const e of es) e.doc ? r[e.col][e.id] = e.doc : delete r[e.col][e.id]
  return r
}

describe('disponibilités', () => {
  it('écarte congé, jour non travaillé, horaire et mission en même temps', () => {
    const autre = mission({ id: 'o', affectes: ['ana'], debut: '15:00', fin: '17:00' })
    const d = base(autre)
    d.membres.bea.absences = [{ du: AUJ, au: AUJ }]
    d.membres.cle.a = '15:00'
    expect(R.dispo(d, 'ana', mission()).raison).toMatch(/Déjà en mission/)
    expect(R.dispo(d, 'bea', mission()).raison).toMatch(/congé/)
    expect(R.dispo(d, 'cle', mission()).raison).toMatch(/Disponible de/)
    expect(R.dispo(d, 'ana', mission({ date: '2027-01-03' })).raison).toMatch(/Ne travaille pas/)
  })
  it('accepte deux missions qui se suivent et ignore les annulées', () => {
    const d = base(mission({ id: 'o', affectes: ['ana'], debut: '12:00', fin: '14:00' }), mission({ id: 'x', affectes: ['ana'], etape: 'annulee' }))
    expect(R.dispo(d, 'ana', mission()).libre).toBe(true)
  })
})

describe('proposer et choisir', () => {
  it('confirme seule la seule personne demandée', () => {
    const d = base()
    const m = R.repondre(d, R.proposer(d, mission(), ['ana'], t), 'ana', true, t)
    expect(m.affectes).toEqual(['ana'])
    expect(R.etat(m, t)).toBe('confirmee')
  })
  it('laisse choisir quand plusieurs peuvent venir, puis prévient les autres', () => {
    const d = base()
    let m = R.proposer(d, mission(), ['ana', 'bea'], t)
    m = R.repondre(d, m, 'ana', true, t)
    m = R.repondre(d, m, 'bea', true, t)
    expect(m.affectes).toEqual([])
    m = R.retenir(d, m, 'bea', t)
    expect(m.affectes).toEqual(['bea'])
    expect(m.demandes).toMatchObject([{ membreId: 'ana', reponse: 'prise' }])
  })
  it("confirme l'accord déjà donné quand l'autre refuse", () => {
    const d = base()
    let m = R.repondre(d, R.proposer(d, mission(), ['ana', 'bea'], t), 'ana', true, t)
    m = R.repondre(d, m, 'bea', false, t)
    expect(m.affectes).toEqual(['ana'])
  })
  it('reste incomplète tant que la deuxième personne manque', () => {
    const d = base()
    const m = R.retenir(d, mission({ besoin: 2 }), 'ana', t)
    expect(R.manque(m)).toBe(1)
    expect(R.etat(m, t)).toBe('a_affecter')
  })
})

describe('remplacer', () => {
  it('garde les tâches faites et rouvre la mission', () => {
    const d = base()
    const m = R.liberer(d, mission({ affectes: ['ana'], etape: 'encours', taches: [{ nom: 'Sols', faite: true }] }), 'ana', 'malade', t)
    expect(m).toMatchObject({ affectes: [], etape: 'ouverte', taches: [{ faite: true }] })
    expect(R.etat(m, t)).toBe('a_affecter')
  })
  it('ne touche pas les autres passages du forfait', () => {
    let d = base()
    d = appliquer(d, R.enregistrerForfait(d, forfait, t))
    const id = R.idPassage(forfait, AUJ)
    d.missions[id] = R.liberer(d, d.missions[id], 'ana', 'malade', t)
    expect(d.missions[R.idPassage(forfait, '2026-12-30')].affectes).toEqual(['ana'])
  })
  it("une absence libère toutes les missions de la période, pas les autres", () => {
    let d = base()
    d = appliquer(d, R.enregistrerForfait(d, forfait, t))
    d = appliquer(d, R.poserAbsence(d, 'ana', AUJ, '2026-12-31', '', t))
    expect(d.missions[R.idPassage(forfait, '2026-12-30')].affectes).toEqual([])
    expect(d.missions[R.idPassage(forfait, '2027-01-04')].affectes).toEqual(['ana'])
  })
})

describe('forfaits', () => {
  it('crée les bons jours, sans doublon', () => {
    let d = base()
    d = appliquer(d, R.enregistrerForfait(d, forfait, t))
    const dates = Object.values(d.missions).map(m => m.date).sort()
    expect(dates.slice(0, 3)).toEqual(['2026-12-28', '2026-12-30', '2027-01-04'])
    expect(R.completerForfaits(d, t)).toEqual([])
  })
  it("l'arrêt retire le futur, garde le passé et le passage annulé", () => {
    let d = base()
    d = appliquer(d, R.enregistrerForfait(d, forfait, t))
    const a = R.idPassage(forfait, AUJ), b = R.idPassage(forfait, '2026-12-30')
    d.missions[a] = { ...d.missions[a], etape: 'validee' }
    d.missions[b] = R.annuler(d.missions[b], '', t)
    d = appliquer(d, R.enregistrerForfait(d, { ...forfait, jusquau: AUJ }, t))
    expect(Object.keys(d.missions).sort()).toEqual([a, b])
  })
  it('garde un passage décalé quand le forfait change', () => {
    let d = base()
    d = appliquer(d, R.enregistrerForfait(d, forfait, t))
    const id = R.idPassage(forfait, '2026-12-30')
    d.missions[id] = R.modifier(d.missions[id], { clientId: 'c', date: '2026-12-31', debut: '14:00', fin: '16:00', besoin: 1, note: '', taches: ['Sols'] }, t)
    d = appliquer(d, R.enregistrerForfait(d, { ...forfait, debut: '15:00' }, t))
    expect(d.missions[id]).toMatchObject({ date: '2026-12-31', debut: '14:00' })
    expect(d.missions[R.idPassage(forfait, '2027-01-04')].debut).toBe('15:00')
  })
})

describe("forfait et heure du jour", () => {
  it("ne crée pas un passage déjà passé aujourd'hui, et garde celui qui existe", () => {
    const tot = { ...forfait, debut: '08:00', fin: '09:00' }, id = R.idPassage(tot, AUJ)
    let d = appliquer(base(), R.enregistrerForfait(base(), tot, t))
    expect(d.missions[id]).toBeUndefined()
    d = base(mission({ id, forfaitId: 'f', debut: '08:00', fin: '09:00', affectes: ['ana'] }))
    d = appliquer(d, R.enregistrerForfait(d, { ...tot, habituels: ['bea'] }, t))
    expect(d.missions[id].affectes).toEqual(['ana'])
  })
})

describe('client qui change', () => {
  const s = { clientId: 'c', date: AUJ, debut: '14:00', fin: '16:00', besoin: 1, note: '', taches: ['Sols'] }
  it("un nouvel horaire demande une nouvelle confirmation", () => {
    const m = R.modifier(mission({ affectes: ['ana'] }), { ...s, debut: '15:00', fin: '17:00' }, t)
    expect(m.affectes).toEqual([])
    expect(m.demandes).toMatchObject([{ membreId: 'ana', reponse: 'attente', aReconfirmer: true }])
  })
  it('une consigne changée garde la personne', () => {
    expect(R.modifier(mission({ affectes: ['ana'] }), { ...s, note: 'Attention au chat' }, t).affectes).toEqual(['ana'])
  })
})

describe('alertes', () => {
  it('signale un retard après 15 minutes, pas avant', () => {
    const m = (debut: string) => mission({ affectes: ['ana'], debut, fin: '12:00' })
    expect(R.alertes(base(m('09:46')), t)).toHaveLength(0)
    expect(R.alertes(base(m('09:45')), t)[0]).toMatchObject({ urgent: true, titre: 'ana : pas commencé depuis 15\u00a0min' })
  })
  it('signale une demande sans réponse selon le délai', () => {
    const m = (date: string, min: number) => mission({ date, demandes: [{ membreId: 'ana', reponse: 'attente', envoyeeA: t - min * 60000 }] })
    expect(R.alertes(base(m(AUJ, 15)), t)).toHaveLength(1)
    expect(R.alertes(base(m('2026-12-29', 60)), t)).toHaveLength(0)
    expect(R.alertes(base(m('2026-12-29', 120)), t)).toHaveLength(1)
  })
})

describe('message partagé', () => {
  it("ne contient jamais le code ni la clé, et l'adresse seulement après confirmation", () => {
    const avant = R.messagePour(base(), mission(), 'ana', 'lundi')
    const apres = R.messagePour(base(), mission({ affectes: ['ana'] }), 'ana', 'lundi')
    for (const x of [avant, apres]) expect(x).not.toMatch(/CODE4821|BOITE77/)
    expect(avant).not.toContain('1 rue A')
    expect(apres).toContain('1 rue A')
  })
  it('met le numéro au format international', () => {
    expect(R.telInternational('06 39 98 00 01')).toBe('33639980001')
    expect(R.telInternational('+33 6 39 98 00 01')).toBe('33639980001')
  })
})
