import { useEffect, useState } from 'react'
import { dateCourte, deMinutes, jourSemaine, minutes, quand } from '../dates'
import { aujourdhui, maintenant, nouvelId } from '../magasin'
import * as R from '../regles'
import type { Client, Donnees, Forfait, Mission } from '../types'
import { agir, aller, Champ, ChoixJours, dire, Entete, ListeTaches, remplacer, retour, Volet } from '../ui'

interface Brouillon {
  clientId: string; nouveau: { nom: string; adresse: string; ville: string; tel: string; acces: string; cles: string }
  date: string; debut: string; fin: string; besoin: number; taches: string[]; note: string
  repete: boolean; jours: number[]; habituels: string[]
}
const CLE = 'chef-equipe:brouillon'
const lireBrouillon = (): Brouillon | null => { try { return JSON.parse(sessionStorage.getItem(CLE) ?? 'null') } catch { return null } }
const garder = (b: Brouillon | null) => { try { b ? sessionStorage.setItem(CLE, JSON.stringify(b)) : sessionStorage.removeItem(CLE) } catch { /* sans importance */ } }

/** Crée une mission ou un forfait, ou modifie l'un des deux. */
export function FormMission({ d, mission, forfait, date }: { d: Donnees; mission?: Mission; forfait?: Forfait; date?: string }) {
  const auj = aujourdhui(), creation = !mission && !forfait
  const [b, regler] = useState<Brouillon>(() => {
    const vide = { nom: '', adresse: '', ville: '', tel: '', acces: '', cles: '' }
    const src = mission ?? forfait
    if (src) return { clientId: src.clientId, nouveau: vide, date: mission?.date ?? forfait!.depuis, debut: src.debut, fin: src.fin, besoin: src.besoin,
      taches: mission ? mission.taches.map(x => x.nom) : forfait!.taches, note: mission?.note ?? '', repete: !!forfait, jours: forfait?.jours ?? [], habituels: forfait?.habituels ?? [] }
    const garde = lireBrouillon()
    if (garde) return date ? { ...garde, date } : garde
    return { clientId: '', nouveau: vide, date: date ?? auj, debut: '09:00', fin: '11:00', besoin: 1, taches: [], note: '', repete: false, jours: [], habituels: [] }
  })
  const [essaye, reglerEssaye] = useState(false)
  const [arret, ouvrirArret] = useState(false)
  // Un appel peut couper la saisie : on garde le brouillon.
  useEffect(() => { if (creation) garder(b) }, [b])
  const maj = (x: Partial<Brouillon>) => regler(y => ({ ...y, ...x }))
  const majN = (x: Partial<Brouillon['nouveau']>) => maj({ nouveau: { ...b.nouveau, ...x } })

  const err = {
    client: !b.clientId ? 'Choisissez un client.' : b.clientId === '+' && !b.nouveau.nom.trim() ? 'Donnez un nom au client.' : '',
    date: !b.date ? 'Choisissez une date.' : creation && b.date < auj ? 'Cette date est passée.' : '',
    heure: !b.debut || !b.fin || b.fin <= b.debut ? "L'heure de fin doit être après le début." : '',
    jours: b.repete && !b.jours.length ? 'Choisissez au moins un jour.' : '',
  }
  const bon = !Object.values(err).some(Boolean)

  const enregistrer = () => {
    reglerEssaye(true)
    if (!bon) return dire('Il manque une information.')
    const t = maintenant()
    const client: Client | null = b.clientId === '+' ? { id: nouvelId('c'), ...b.nouveau, nom: b.nouveau.nom.trim(), consignes: '', taches: b.taches } : null
    const clientId = client?.id ?? b.clientId
    const lotClient = client ? [{ col: 'clients' as const, id: client.id, doc: client }] : []
    if (b.repete) {
      const f: Forfait = { ...forfait, id: forfait?.id ?? nouvelId('f'), clientId, jours: b.jours, debut: b.debut, fin: b.fin, besoin: b.besoin, habituels: b.habituels.slice(0, b.besoin), taches: b.taches, depuis: b.date }
      const lot = R.enregistrerForfait(d, f, t)
      const n = lot.filter(e => e.col === 'missions' && e.doc).length
      agir(forfait ? 'Forfait modifié, à partir des prochains passages' : `Forfait créé, ${n} passage${n > 1 ? 's' : ''} au calendrier`, [...lotClient, ...lot])
      garder(null)
      return forfait ? retour('clients') : remplacer('calendrier')
    }
    const s = { clientId, date: b.date, debut: b.debut, fin: b.fin, besoin: b.besoin, note: b.note.trim(), taches: b.taches }
    if (mission) {
      const m = R.modifier(mission, { ...s, besoin: Math.max(s.besoin, mission.affectes.length) }, t)
      const reconfirmer = m.demandes.some(x => x.aReconfirmer) && !mission.demandes.some(x => x.aReconfirmer)
      const noms = mission.affectes.filter(x => x !== R.MOI).map(x => R.nomDe(d, x)).join(' et ')
      agir(reconfirmer ? 'Horaire changé : il faut confirmer de nouveau' : noms ? `Fiche modifiée, pensez à prévenir ${noms}` : 'Fiche modifiée', [...lotClient, { col: 'missions', id: m.id, doc: m }])
      return retour('mission-' + m.id)
    }
    const m: Mission = { ...s, id: nouvelId('m'), taches: b.taches.map(nom => ({ nom, faite: false })), etape: 'ouverte', affectes: [], demandes: [], histoire: [{ a: t, texte: 'Mission créée' }] }
    agir('Mission créée', [...lotClient, { col: 'missions', id: m.id, doc: m }])
    garder(null)
    remplacer('mission-' + m.id)
    setTimeout(() => aller('choisir-' + m.id), 0)
  }

  const clients = Object.values(d.clients).sort((x, y) => x.nom.localeCompare(y.nom))
  const montre = (e: string) => essaye && e ? e : undefined
  return <form noValidate onSubmit={e => { e.preventDefault(); enregistrer() }}>
    <Entete titre={mission ? 'Modifier la mission' : forfait ? 'Modifier le forfait' : 'Nouvelle mission'} secours={mission ? 'mission-' + mission.id : 'journee'} />
    <div className="deux">
      <div>
        <Champ nom="Client" erreur={montre(err.client)}><select id="f-client" value={b.clientId} onChange={e => {
          const c = d.clients[e.target.value]; maj({ clientId: e.target.value, ...(c && creation ? { taches: c.taches } : {}) }) }}>
          <option value="" disabled>Choisir…</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}<option value="+">Nouveau client…</option></select></Champ>
        {b.clientId === '+' && <div className="encart">
          <Champ nom="Nom du client"><input id="n-nom" value={b.nouveau.nom} onChange={e => majN({ nom: e.target.value })} /></Champ>
          <Champ nom="Adresse"><input id="n-adresse" autoComplete="off" value={b.nouveau.adresse} onChange={e => majN({ adresse: e.target.value })} /></Champ>
          <div className="moities"><Champ nom="Ville"><input id="n-ville" value={b.nouveau.ville} onChange={e => majN({ ville: e.target.value })} /></Champ>
            <Champ nom="Téléphone"><input id="n-tel" type="tel" value={b.nouveau.tel} onChange={e => majN({ tel: e.target.value })} /></Champ></div>
          <Champ nom="Code d'accès"><input id="n-acces" autoComplete="off" value={b.nouveau.acces} onChange={e => majN({ acces: e.target.value })} /></Champ>
          <Champ nom="Où sont les clés"><input id="n-cles" autoComplete="off" value={b.nouveau.cles} onChange={e => majN({ cles: e.target.value })} /></Champ></div>}
        {creation && <div className="bascule large" role="group" aria-label="Fréquence">
          <button type="button" aria-pressed={!b.repete} onClick={() => maj({ repete: false })}>Une seule fois</button>
          <button type="button" aria-pressed={b.repete} onClick={() => maj({ repete: true, jours: b.jours.length ? b.jours : b.date ? [jourSemaine(b.date)] : [] })}>Chaque semaine</button></div>}
        {!forfait && <Champ nom={b.repete ? 'À partir du' : 'Date'} erreur={montre(err.date)}><input id="f-date" type="date" min={creation ? auj : undefined} value={b.date} onChange={e => maj({ date: e.target.value })} /></Champ>}
        {b.repete && <div className="champ"><span>Jours de passage</span><ChoixJours nom="Jours de passage" valeur={b.jours} changer={jours => maj({ jours })} />{montre(err.jours) && <em role="alert">{err.jours}</em>}</div>}
        <div className="moities">
          <Champ nom="Début"><input id="f-debut" type="time" step={300} value={b.debut} onChange={e => { const x = e.target.value
            maj({ debut: x, ...(x && b.debut && b.fin > b.debut ? { fin: deMinutes(Math.min(1439, minutes(x) + minutes(b.fin) - minutes(b.debut))) } : {}) }) }} /></Champ>
          <Champ nom="Fin" erreur={montre(err.heure)}><input id="f-fin" type="time" step={300} value={b.fin} onChange={e => maj({ fin: e.target.value })} /></Champ></div>
      </div>
      <div>
        <div className="champ"><span>Nombre de personnes</span><div className="compteur">
          <button type="button" className="btn" aria-label="Une de moins" disabled={b.besoin <= Math.max(1, mission?.affectes.length ?? 1)} onClick={() => maj({ besoin: b.besoin - 1 })}>−</button>
          <output>{b.besoin}</output><button type="button" className="btn" aria-label="Une de plus" disabled={b.besoin >= 9} onClick={() => maj({ besoin: b.besoin + 1 })}>+</button></div></div>
        {b.repete && <div className="champ"><span>{b.besoin > 1 ? 'Personnes habituelles' : 'Personne habituelle'}</span><div className="puces choix">
          {[...Object.values(d.membres), { id: R.MOI, nom: 'Moi' }].map(x => { const pris = b.habituels.includes(x.id)
            return <button type="button" key={x.id} aria-pressed={pris} onClick={() => maj({ habituels: pris ? b.habituels.filter(i => i !== x.id) : b.besoin === 1 ? [x.id] : [...b.habituels, x.id].slice(-b.besoin) })}>{x.nom}</button> })}</div>
          <small>Confirmée d'office à chaque passage, sauf absence.</small></div>}
        <ListeTaches valeur={b.taches} changer={taches => maj({ taches })} />
        {!b.repete && <Champ nom="Consigne pour cette fois" aide="Les codes et les clés sont dans la fiche client."><textarea id="f-note" rows={2} value={b.note} onChange={e => maj({ note: e.target.value })} /></Champ>}
        {forfait && <p className="doux">Les passages déjà faits, ou changés à la main, restent comme ils sont.</p>}
      </div>
    </div>
    <div className="barre-action fixe"><button className="btn fort">{creation ? (b.repete ? 'Créer le forfait' : 'Créer et trouver quelqu’un') : 'Enregistrer'}</button></div>
    {forfait && !forfait.jusquau && <button type="button" className="btn danger" onClick={() => ouvrirArret(true)}>Arrêter le forfait</button>}
    {forfait?.jusquau && <p className="encadre">Forfait arrêté après le {dateCourte(forfait.jusquau)}.</p>}
    {arret && forfait && <Volet titre="Arrêter ce forfait ?" fermer={() => ouvrirArret(false)}>
      <p>Les passages après {quand(auj, auj)} sont retirés. Les missions passées restent.</p>
      <button type="button" className="btn danger large" onClick={() => { agir('Forfait arrêté', R.enregistrerForfait(d, { ...forfait, jusquau: auj }, maintenant())); retour('clients') }}>Arrêter le forfait</button></Volet>}
  </form>
}
