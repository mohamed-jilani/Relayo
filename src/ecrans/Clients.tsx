import { useState } from 'react'
import { dateCourte, JOURS_COURTS, plage, SEMAINE } from '../dates'
import { aujourdhui, nouvelId } from '../magasin'
import * as R from '../regles'
import type { Client, Donnees } from '../types'
import { agir, aller, Champ, Contact, Entete, Icone, LigneMission, ListeTaches, remplacer } from '../ui'

const actif = (d: Donnees, id: string) => Object.values(d.forfaits).filter(f => f.clientId === id && (!f.jusquau || f.jusquau > aujourdhui()))
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Clients({ d }: { d: Donnees }) {
  const [q, chercher] = useState('')
  const l = Object.values(d.clients).filter(c => simple(c.nom + ' ' + c.ville).includes(simple(q))).sort((a, b) => a.nom.localeCompare(b.nom))
  return <><Entete titre="Clients"><button className="btn fort" onClick={() => aller('client-nouveau')}><Icone n="plus" />Ajouter</button></Entete>
    <div className="recherche"><Icone n="chercher" /><input id="c-q" type="search" aria-label="Chercher un client" placeholder="Nom ou ville" value={q} onChange={e => chercher(e.target.value)} /></div>
    <div className="liste">{l.map(c => { const f = actif(d, c.id)
      return <button className="ligne" key={c.id} onClick={() => aller('client-' + c.id)}><span className="ligne-texte"><b>{c.nom}</b><span>{c.ville || 'Ville non renseignée'}{f.length ? ', forfait' : ''}</span></span><Icone n="suite" /></button> })}</div>
    {!l.length && <p className="doux">{q ? 'Aucun client ne correspond.' : 'Aucun client pour le moment.'}</p>}</>
}

export function FicheClient({ d, id, t }: { d: Donnees; id: string; t: number }) {
  const neuf = id === 'nouveau', auj = aujourdhui()
  const [c, regler] = useState<Client>(() => d.clients[id] ?? { id: nouvelId('c'), nom: '', tel: '', adresse: '', ville: '', acces: '', cles: '', consignes: '', taches: [] })
  const [edite, editer] = useState(neuf), [essaye, essayer] = useState(false), [codes, voir] = useState(false)
  const vrai = d.clients[id], maj = (x: Partial<Client>) => regler({ ...c, ...x })
  if (edite) return <form noValidate onSubmit={e => { e.preventDefault(); essayer(true); if (!c.nom.trim()) return
    agir(neuf ? 'Client ajouté' : 'Fiche client enregistrée', [{ col: 'clients', id: c.id, doc: { ...c, nom: c.nom.trim() } }]); neuf ? remplacer('client-' + c.id) : editer(false) }}>
    <Entete titre={neuf ? 'Nouveau client' : 'Modifier le client'} secours="clients" />
    <div className="deux"><div>
      <Champ nom="Nom" erreur={essaye && !c.nom.trim() ? 'Donnez un nom.' : undefined}><input id="c-nom" value={c.nom} onChange={e => maj({ nom: e.target.value })} /></Champ>
      <Champ nom="Téléphone"><input id="c-tel" type="tel" value={c.tel} onChange={e => maj({ tel: e.target.value })} /></Champ>
      <Champ nom="Adresse"><input id="c-adresse" autoComplete="off" value={c.adresse} onChange={e => maj({ adresse: e.target.value })} /></Champ>
      <Champ nom="Ville"><input id="c-ville" value={c.ville} onChange={e => maj({ ville: e.target.value })} /></Champ></div><div>
      <Champ nom="Code d'accès"><input id="c-acces" autoComplete="off" value={c.acces} onChange={e => maj({ acces: e.target.value })} /></Champ>
      <Champ nom="Où sont les clés"><input id="c-cles" autoComplete="off" value={c.cles} onChange={e => maj({ cles: e.target.value })} /></Champ>
      <Champ nom="Consignes habituelles"><textarea id="c-consignes" rows={2} value={c.consignes} onChange={e => maj({ consignes: e.target.value })} /></Champ>
      <ListeTaches valeur={c.taches} changer={taches => maj({ taches })} /></div></div>
    <div className="barre-action fixe"><button className="btn fort">Enregistrer</button></div></form>
  if (!vrai) return <Entete titre="Client introuvable" secours="clients" />
  const ms = Object.values(d.missions).filter(m => m.clientId === id && m.date >= auj).sort(R.parHeure).slice(0, 8)
  return <><Entete titre={vrai.nom} sous={[vrai.adresse, vrai.ville].filter(Boolean).join(', ')} secours="clients"><button className="btn" onClick={() => { regler(vrai); editer(true) }}>Modifier</button></Entete>
    <Contact tel={vrai.tel} nom={vrai.nom} />
    <div className="deux"><div><section><h2>Accès et consignes</h2>
      {codes ? <dl><dt>Code</dt><dd>{vrai.acces || 'Pas de code'}</dd><dt>Clés</dt><dd>{vrai.cles || 'Pas de clé'}</dd></dl> : <button className="btn" onClick={() => voir(true)}><Icone n="cle" />Afficher les codes</button>}
      {vrai.consignes && <p>{vrai.consignes}</p>}{vrai.taches.length > 0 && <p className="doux">Tâches habituelles : {vrai.taches.join(', ').toLowerCase()}.</p>}</section>
      <section><h2>Forfait</h2>{actif(d, id).map(f => <button className="ligne" key={f.id} onClick={() => aller('forfait-' + f.id)}><span className="ligne-texte"><b>{SEMAINE.filter(j => f.jours.includes(j)).map(j => JOURS_COURTS[j]).join(', ')}</b>
        <span>{plage(f)}, {f.habituels.map(x => R.nomDe(d, x)).join(' et ') || 'personne fixe à choisir'}</span></span><Icone n="suite" /></button>)}
        {!actif(d, id).length && <p className="doux">Pas de forfait en cours. Pour en créer un, faites une nouvelle mission « Chaque semaine ».</p>}</section></div>
      <section><h2>Prochaines missions</h2>{ms.length ? <div className="liste">{ms.map(m => <LigneMission key={m.id} d={d} m={m} t={t} date={dateCourte(m.date)} />)}</div> : <p className="doux">Aucune mission prévue.</p>}</section></div></>
}
