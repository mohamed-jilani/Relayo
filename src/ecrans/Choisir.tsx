import { useState } from 'react'
import { plage, quand } from '../dates'
import { aujourdhui, maintenant } from '../magasin'
import * as R from '../regles'
import type { Donnees, Mission } from '../types'
import { agirMission, Entete, retour, Volet } from '../ui'

export function Choisir({ d, m }: { d: Donnees; m: Mission }) {
  const [ids, regler] = useState<string[]>([])
  const [forcer, demander] = useState<null | (() => void)>(null)
  const c = R.clientDe(d, m), n = R.manque(m), l = R.candidats(d, m)
  const libres = l.filter(x => x.libre), autres = l.filter(x => !x.libre)
  const urgent = m.date === aujourdhui()
  const verifier = (f: () => void) => ids.some(i => !l.find(x => x.membreId === i)?.libre) ? demander(() => f) : f()
  const fini = () => retour('mission-' + m.id)
  const proposer = () => { agirMission(ids.length > 1 ? `${ids.length} demandes notées. Envoyez-les par WhatsApp ou par téléphone.` : 'Demande notée. Envoyez-la par WhatsApp ou par téléphone.', R.proposer(d, m, ids, maintenant())); fini() }
  const affecter = (qui: string[]) => { agirMission(`${qui.map(i => R.nomDe(d, i)).join(' et ')} : c'est confirmé`, qui.reduce((r, i) => R.retenir(d, r, i, maintenant()), m)); fini() }
  const moi = R.dispo(d, R.MOI, m)

  const Ligne = ({ x }: { x: R.Dispo }) => { const refus = R.aRefuse(m, x.membreId)
    return <label className="candidat"><input type="checkbox" checked={ids.includes(x.membreId)} onChange={() => regler(ids.includes(x.membreId) ? ids.filter(i => i !== x.membreId) : [...ids, x.membreId])} />
      <span className="ligne-texte"><b>{R.nomDe(d, x.membreId)}</b><span>{refus ? 'A déjà dit non pour cette mission' : x.libre ? (x.passages ? `Déjà venu·e ${x.passages} fois chez ce client` : d.membres[x.membreId]?.equipe) : x.raison}</span></span></label> }

  if (!n) return <><Entete titre="Mission complète" secours={'mission-' + m.id} /><p>Tout le monde est trouvé pour {c.nom}.</p></>
  return <>
    <Entete titre={n > 1 ? `Trouver ${n} personnes` : "Trouver quelqu'un"} sous={`${c.nom}, ${quand(m.date, aujourdhui())}, ${plage(m)}`} secours={'mission-' + m.id} />
    {urgent && <p className="encadre">C'est pour aujourd'hui : cochez plusieurs personnes pour leur demander en même temps.</p>}
    <section><h2>{libres.length ? `${libres.length} libre${libres.length > 1 ? 's' : ''}` : 'Personne n’est libre'}</h2>
      {!libres.length && <p>Vous pouvez changer l'heure, prendre la mission vous-même ou l'annuler depuis sa fiche.</p>}
      <div className="liste">{libres.map(x => <Ligne key={x.membreId} x={x} />)}</div></section>
    {moi.libre ? <button className="btn suite" onClick={() => affecter([R.MOI])}>Je prends la mission moi-même</button>
      : <p className="doux">Vous avez déjà une mission à cette heure.</p>}
    {autres.length > 0 && <section><h2>Pas libres</h2><div className="liste">{autres.map(x => <Ligne key={x.membreId} x={x} />)}</div></section>}
    {ids.length > 0 && <div className="barre-action">
      <button className="btn fort" onClick={() => verifier(proposer)}>Demander{ids.length > 1 ? ` à ${ids.length}` : ''}</button>
      {ids.length <= n && <button className="btn" onClick={() => verifier(() => affecter(ids))}>Déjà d'accord</button>}</div>}
    {forcer && <Volet titre="Cette personne n'est pas libre" fermer={() => demander(null)}>
      <ul>{ids.map(i => l.find(x => x.membreId === i)!).filter(x => x && !x.libre).map(x => <li key={x.membreId}>{R.nomDe(d, x.membreId)} : {x.raison.toLowerCase()}</li>)}</ul>
      <button className="btn fort large" onClick={forcer}>Continuer quand même</button></Volet>}
  </>
}
