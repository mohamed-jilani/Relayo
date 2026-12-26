import { useState } from 'react'
import { dateLongue, plage, quand, versHeure, heureFr, versJour } from '../dates'
import { aujourdhui, maintenant, useLiens } from '../magasin'
import * as R from '../regles'
import type { Donnees, Mission as M } from '../types'
import { agirMission, aller, Champ, Contact, Entete, Icone, Pastille, Volet } from '../ui'

const MOTIFS = ['Malade', 'Absence imprévue', 'Ne répond pas', "N'est pas venu·e", 'Doit arrêter en cours de mission']

export function Mission({ d, m, t }: { d: Donnees; m: M; t: number }) {
  const [volet, ouvrir] = useState<null | 'annuler' | 'terminer' | 'correction' | { remplacer: string }>(null)
  const [codes, voirCodes] = useState(false)
  const [txt, reglerTxt] = useState('')
  const c = R.clientDe(d, m), e = R.etat(m, t), n = R.manque(m), auj = aujourdhui()
  const fermee = m.etape === 'validee' || m.etape === 'annulee'
  const fermer = () => { ouvrir(null); reglerTxt('') }
  const faites = m.taches.filter(x => x.faite).length
  const relies = new Set(useLiens().map(l => l.membreId)), adresseApp = (id: string) => relies.has(id) ? location.origin : ''
  const demandes = m.demandes.filter(x => x.reponse !== 'prise' || !fermee)

  return <>
    <Entete titre={c.nom} sous={`${dateLongue(m.date)}, ${plage(m)}`} secours="journee">
      {!fermee && <button className="btn" onClick={() => aller('modifier-' + m.id)}>Modifier</button>}</Entete>
    <div className="etat-ligne"><Pastille e={e} />{m.forfaitId && <button className="lien" onClick={() => aller('forfait-' + m.forfaitId)}>Fait partie d'un forfait</button>}</div>
    {m.correction && <p className="encadre">Correction demandée : {m.correction}</p>}

    {m.probleme && !fermee && <div className="encadre probleme"><p><b>Problème signalé</b><br />{m.probleme}</p><button className="btn" onClick={() => agirMission('Problème réglé', R.reglerProbleme(m, maintenant()))}>C'est réglé</button></div>}

    <div className="deux">
      <div>
        <section><h2>{m.besoin > 1 ? `Équipe, ${m.affectes.length} sur ${m.besoin}` : 'Qui y va'}</h2>
          {m.affectes.map(id => { const x = d.membres[id]; return <div className="personne" key={id}>
            <div className="personne-haut"><b>{R.nomDe(d, id)}</b>
              {!fermee && m.etape !== 'terminee' && <button className="btn" onClick={() => ouvrir({ remplacer: id })}>Remplacer</button>}</div>
            {x && !fermee && <Contact tel={x.tel} nom={x.nom} texte={R.messagePour(d, m, id, dateLongue(m.date), adresseApp(id))} />}
          </div> })}
          {demandes.map(o => <div className="personne" key={o.membreId}>
            <div className="personne-haut"><b>{R.nomDe(d, o.membreId)}</b><span className={'reponse ' + o.reponse}>{
              { attente: o.aReconfirmer ? 'Doit confirmer le nouvel horaire' : `Demandé ${versJour(new Date(o.envoyeeA)) === auj ? 'à ' + heureFr(versHeure(new Date(o.envoyeeA))) : quand(versJour(new Date(o.envoyeeA)), auj)}`, accepte: 'Accepte', refuse: 'Ne peut pas', prise: 'Mission déjà prise' }[o.reponse]}</span></div>
            {o.reponse === 'attente' && !fermee && <>
              {relies.has(o.membreId) && <p className="doux">La demande est dans son application. Sa réponse s'affichera ici.</p>}
              {d.membres[o.membreId] && <Contact tel={d.membres[o.membreId].tel} nom={R.nomDe(d, o.membreId)} texte={R.messagePour(d, m, o.membreId, dateLongue(m.date), adresseApp(o.membreId))} />}
              <div className="trois"><button className="btn fort" onClick={() => agirMission(`${R.nomDe(d, o.membreId)} accepte`, R.repondre(d, m, o.membreId, true, maintenant()))}>A dit oui</button>
                <button className="btn" onClick={() => agirMission(`${R.nomDe(d, o.membreId)} ne peut pas`, R.repondre(d, m, o.membreId, false, maintenant()))}>A dit non</button>
                <button className="btn" onClick={() => agirMission('Relance notée', R.relancer(d, m, o.membreId, maintenant()))}>J'ai relancé</button></div></>}
            {o.reponse === 'accepte' && !fermee && <button className="btn fort large" onClick={() => agirMission(`${R.nomDe(d, o.membreId)} est sur la mission`, R.retenir(d, m, o.membreId, maintenant()))}>Choisir {R.nomDe(d, o.membreId)}</button>}
          </div>)}
          {n > 0 && !fermee && <button className={'btn large' + (e === 'a_affecter' ? ' fort' : '')} onClick={() => aller('choisir-' + m.id)}>
            {e === 'a_affecter' ? `Trouver ${n > 1 ? n + ' personnes' : "quelqu'un"}` : "Demander à quelqu'un d'autre"}</button>}
        </section>

        {!fermee && m.affectes.length > 0 && !n && <section><h2>Suivi</h2>
          {m.etape === 'ouverte' && <button className="btn fort large" onClick={() => agirMission('Mission commencée', R.commencer(m, maintenant()))}>Noter le début</button>}
          {m.etape === 'encours' && <><p className="doux">Commencée{m.debutReel && ` à ${heureFr(m.debutReel)}`}.</p>
            <button className="btn fort large" onClick={() => { reglerTxt(versHeure(new Date(maintenant()))); ouvrir('terminer') }}>Noter la fin</button></>}
          {m.etape === 'terminee' && <><p>De {heureFr(m.debutReel ?? m.debut)} à {heureFr(m.finReelle ?? m.fin)}, pour {plage(m)} prévu. {faites} tâche{faites > 1 ? 's' : ''} sur {m.taches.length}.</p>
            <div className="trois"><button className="btn fort" onClick={() => agirMission('Mission validée', R.valider(m, maintenant()))}>Valider</button>
              <button className="btn" onClick={() => ouvrir('correction')}>Demander une correction</button></div></>}
        </section>}

        <section><h2>Tâches, {faites} sur {m.taches.length}</h2>
          <div className="coches">{m.taches.map((x, i) => <label key={x.nom}><input type="checkbox" checked={x.faite} disabled={fermee}
            onChange={() => agirMission(x.faite ? `${x.nom} : à refaire` : `${x.nom} : fait`, { ...m, taches: m.taches.map((y, k) => k === i ? { ...y, faite: !y.faite } : y) })} />{x.nom}</label>)}</div></section>
      </div>
      <div>
        <section><h2>Sur place</h2><dl>
          <dt><Icone n="lieu" />Adresse</dt><dd>{[c.adresse, c.ville].filter(Boolean).join(', ') || 'Non renseignée'}{c.adresse && <> <a target="_blank" rel="noopener" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${c.adresse}, ${c.ville}`)}>Voir la carte</a></>}</dd>
          <dt><Icone n="cle" />Accès et clés</dt><dd>{codes ? <>{c.acces || 'Pas de code'}<br />{c.cles || 'Pas de clé'}</> : <button className="lien" onClick={() => voirCodes(true)}>Afficher les codes</button>}</dd>
          {(c.consignes || m.note) && <><dt><Icone n="message" />Consignes</dt><dd>{c.consignes}{c.consignes && m.note && <br />}{m.note}</dd></>}
        </dl><button className="lien" onClick={() => aller('client-' + m.clientId)}>Ouvrir la fiche client</button></section>
        <section><h2>Historique</h2><ol className="histoire">{[...m.histoire].reverse().map((h, i) => <li key={i}><time>{quand(versJour(new Date(h.a)), auj)}, {heureFr(versHeure(new Date(h.a)))}</time>{h.texte}</li>)}</ol></section>
        {!fermee && <button className="btn danger" onClick={() => ouvrir('annuler')}>Annuler la mission</button>}
      </div>
    </div>

    {volet && typeof volet === 'object' && <Volet titre={`Remplacer ${R.nomDe(d, volet.remplacer)}`} fermer={fermer}>
      <p>La mission garde ses consignes et ses tâches déjà faites.{m.forfaitId && ' Le changement vaut pour cette date seulement.'} Quelle est la raison ?</p>
      <div className="pile">{MOTIFS.filter((_, i) => i < 4 || m.etape === 'encours').map(x => <button key={x} className="btn" onClick={() => {
        agirMission(`${R.nomDe(d, volet.remplacer)} n'est plus sur la mission`, R.liberer(d, m, volet.remplacer, x.toLowerCase(), maintenant())); fermer(); aller('choisir-' + m.id) }}>{x}</button>)}</div></Volet>}
    {volet === 'annuler' && <Volet titre="Annuler cette mission ?" fermer={fermer}>
      <p>Elle reste dans l'historique.{m.affectes.some(x => x !== R.MOI) && ` Pensez à prévenir ${m.affectes.filter(x => x !== R.MOI).map(x => R.nomDe(d, x)).join(' et ')}.`}</p>
      <Champ nom="Raison (facultatif)"><input value={txt} onChange={x => reglerTxt(x.target.value)} /></Champ>
      <button className="btn danger large" onClick={() => { agirMission('Mission annulée', R.annuler(m, txt.trim(), maintenant())); fermer() }}>Annuler la mission</button></Volet>}
    {volet === 'terminer' && <Volet titre="Heure de fin" fermer={fermer}>
      <Champ nom="Terminée à"><input type="time" value={txt} onChange={x => reglerTxt(x.target.value)} /></Champ>
      <button className="btn fort large" disabled={!txt} onClick={() => { agirMission('Mission terminée, à valider', R.terminer(m, txt, maintenant())); fermer() }}>Enregistrer</button></Volet>}
    {volet === 'correction' && <Volet titre="Demander une correction" fermer={fermer}>
      <Champ nom="Ce qu'il faut refaire"><textarea rows={3} value={txt} onChange={x => reglerTxt(x.target.value)} /></Champ>
      <button className="btn fort large" disabled={!txt.trim()} onClick={() => { agirMission('Correction demandée', R.demanderCorrection(m, txt.trim(), maintenant())); fermer() }}>Enregistrer</button></Volet>}
  </>
}
