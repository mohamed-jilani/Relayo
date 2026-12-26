import { describe, expect, it } from 'vitest'
import { appliquer } from './depot'
import * as P from './partage'
import * as R from './regles'
import type { Donnees, Mission } from './types'

const t = new Date(2026, 11, 28, 10, 0).getTime()
const AUJ = '2026-12-28'
const mb = (id: string) => ({ id, nom: id, tel: '', equipe: '', jours: [1, 2, 3, 4, 5], de: '08:00', a: '19:00', absences: [] })
const ms = (x: Partial<Mission> = {}): Mission => ({ id: 'm', clientId: 'c', date: AUJ, debut: '14:00', fin: '16:00', besoin: 1, taches: [{ nom: 'Sols', faite: false }, { nom: 'Vitres', faite: false }], note: 'Sonner fort', etape: 'ouverte', affectes: [], demandes: [], histoire: [], ...x })
const base = (...l: Mission[]): Donnees => ({ membres: { ana: mb('ana'), bea: mb('bea') }, forfaits: {}, missions: Object.fromEntries(l.map(m => [m.id, m])),
  clients: { c: { id: 'c', nom: 'Mme Client', tel: '0600', adresse: '1 rue A', ville: 'Lyon', acces: 'CODE4821', cles: 'BOITE77', consignes: 'Chat', taches: [] } } })
const LIENS = { ana: 'uA', bea: 'uB' }
const vues = (d: Donnees, quand = t) => P.vuesPour(d, LIENS, 'Cheffe', quand)
const sig = (type: P.TypeSignal, x: Partial<P.Signal> = {}): P.Signal => ({ id: 's', compte: 'uA', type, a: t, missionId: 'm', ...x })
const envoyer = (d: Donnees, s: P.Signal) => appliquer(d, P.appliquerSignal(d, 'ana', s, t))

describe('ce que voit un membre', () => {
  const attente = { membreId: 'ana', reponse: 'attente' as const, envoyeeA: t }
  it("ne donne ni client, ni adresse, ni code avant la confirmation", () => {
    const v = vues(base(ms({ demandes: [attente] })))
    expect(v.partages.m_uA).toMatchObject({ etat: 'demande', ville: 'Lyon' })
    expect(JSON.stringify(v)).not.toMatch(/1 rue A|Mme Client|CODE4821|BOITE77|Sonner|Chat/)
    expect(v.secrets).toEqual({})
  })
  it("donne l'adresse une fois confirmé, et les codes à part, à partir de la veille", () => {
    const v = vues(base(ms({ affectes: ['ana'] })))
    expect(v.partages.m_uA).toMatchObject({ etat: 'confirmee', adresse: '1 rue A, Lyon' })
    expect(JSON.stringify(v.partages)).not.toMatch(/CODE4821|BOITE77/)
    expect(v.secrets.m_uA.de).toBe(new Date(2026, 11, 27).getTime())
    expect(v.partages.m_uB).toBeUndefined()
  })
  it('retire tout à une personne remplacée, et les codes après validation', () => {
    const d = base(ms({ affectes: ['ana'] }))
    const v = vues(base(R.liberer(d, d.missions.m, 'ana', 'malade', t)))
    expect(v.partages).toEqual({}); expect(v.secrets).toEqual({})
    expect(vues(base(ms({ affectes: ['ana'], etape: 'validee' }))).secrets).toEqual({})
  })
  it("n'écrit rien pour un membre non relié ou supprimé", () => {
    const d = base(ms({ affectes: ['ana'] }))
    expect(P.vuesPour(d, {}, '', t).partages).toEqual({})
    delete d.membres.ana
    expect(vues(d).partages).toEqual({})
  })
})

describe("ce qu'envoie un membre", () => {
  const demande = ms({ demandes: [{ membreId: 'ana', reponse: 'attente', envoyeeA: t }] })
  it('accepter confirme la seule personne demandée', () => {
    expect(envoyer(base(demande), sig('accepte')).missions.m.affectes).toEqual(['ana'])
  })
  it('ignore une réponse à une demande retirée ou déjà prise', () => {
    expect(P.appliquerSignal(base(ms()), 'ana', sig('accepte'), t)).toEqual([])
    expect(P.appliquerSignal(base(ms({ demandes: [{ membreId: 'ana', reponse: 'prise', envoyeeA: t }] })), 'ana', sig('accepte'), t)).toEqual([])
  })
  it("ne laisse pas agir sur la mission d'une autre personne", () => {
    for (const x of ['commence', 'termine', 'desiste', 'taches', 'probleme'] as const)
      expect(P.appliquerSignal(base(ms({ affectes: ['bea'] })), 'ana', sig(x), t)).toEqual([])
  })
  it('commence, coche, termine avec les vraies heures', () => {
    let d = base(ms({ affectes: ['ana'] }))
    d = envoyer(d, sig('commence', { a: new Date(2026, 11, 28, 9, 5).getTime() }))
    expect(d.missions.m).toMatchObject({ etape: 'encours', debutReel: '09:05' })
    d = envoyer(d, sig('termine', { faites: ['Sols'], heure: '09:50' }))
    expect(d.missions.m).toMatchObject({ etape: 'terminee', finReelle: '09:50', taches: [{ faite: true }, { faite: false }] })
  })
  it('un désistement en cours garde les tâches faites et rouvre la mission', () => {
    const d = envoyer(base(ms({ affectes: ['ana'], etape: 'encours' })), sig('desiste', { faites: ['Sols'] }))
    expect(d.missions.m).toMatchObject({ etape: 'ouverte', affectes: [], taches: [{ faite: true }, { faite: false }] })
  })
  it('un problème devient une alerte urgente, puis se règle', () => {
    const d = envoyer(base(ms({ affectes: ['ana'] })), sig('probleme', { texte: 'Le code ne marche pas' }))
    expect(R.alertes(d, t)[0]).toMatchObject({ urgent: true, titre: 'Problème : Le code ne marche pas' })
    expect(R.alertes(base(R.reglerProbleme(d.missions.m, t)), t)).toEqual([])
  })
  it('une absence libère ses missions', () => {
    expect(envoyer(base(ms({ affectes: ['ana'] })), sig('absence', { missionId: undefined, du: AUJ, au: AUJ })).missions.m.affectes).toEqual([])
  })
})

it("l'empreinte ignore l'ordre des clés", () => {
  expect(P.empreinte({ a: 1, b: { c: 2, d: 3 } })).toBe(P.empreinte({ b: { d: 3, c: 2 }, a: 1 }))
})
