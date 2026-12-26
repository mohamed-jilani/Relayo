import { useState } from 'react'
import { dateCourte, heureFr, JOURS_COURTS, plusJours, SEMAINE } from '../dates'
import { aujourdhui, maintenant, nouvelId, useLiens, useSession, voirComme } from '../magasin'
import { APP_NAME } from '../config'
import * as R from '../regles'
import type { Donnees, Membre } from '../types'
import { agir, aller, Champ, ChoixJours, Contact, dire, Entete, Icone, LigneMission, remplacer, retour, Volet } from '../ui'

export function Equipe({ d }: { d: Donnees }) {
  const auj = aujourdhui(), relies = new Set(useLiens().map(l => l.membreId)), compte = useSession().phase === 'compte'
  const equipes = new Map<string, Membre[]>()
  for (const x of Object.values(d.membres).sort((a, b) => a.nom.localeCompare(b.nom))) {
    const nom = x.equipe || 'Sans équipe'
    equipes.set(nom, [...(equipes.get(nom) ?? []), x])
  }
  return <><Entete titre="Équipe"><button className="btn fort" onClick={() => aller('membre-nouveau')}><Icone n="plus" />Ajouter</button></Entete>
    {!equipes.size && <p className="doux">Ajoutez les personnes de votre équipe pour leur proposer des missions.</p>}
    {[...equipes].sort((a, b) => a[0].localeCompare(b[0])).map(([nom, l]) => <section key={nom}><h2>{nom}</h2><div className="liste">{l.map(x =>
      <button className="ligne" key={x.id} onClick={() => aller('membre-' + x.id)}><span className="ligne-texte"><b>{x.nom}</b>
        <span>{R.absentLe(x, auj) ? 'En congé aujourd’hui' : `${SEMAINE.filter(j => x.jours.includes(j)).map(j => JOURS_COURTS[j]).join(', ')}, ${heureFr(x.de)} – ${heureFr(x.a)}`}{compte && !relies.has(x.id) && <><br />Pas encore dans l'application</>}</span></span><Icone n="suite" /></button>)}</div></section>)}</>
}

export function FicheMembre({ d, id, t }: { d: Donnees; id: string; t: number }) {
  const auj = aujourdhui(), neuf = id === 'nouveau'
  const [x, regler] = useState<Membre>(() => d.membres[id] ?? { id: nouvelId('p'), nom: '', tel: '', equipe: '', jours: [1, 2, 3, 4, 5], de: '08:00', a: '18:00', absences: [] })
  const [edite, editer] = useState(neuf)
  const [volet, ouvrir] = useState<null | 'absence' | 'retirer'>(null)
  const [abs, reglerAbs] = useState({ du: auj, au: auj, motif: '' })
  const [essaye, essayer] = useState(false)
  const vrai = d.membres[id] ?? x
  const equipes = [...new Set(Object.values(d.membres).map(y => y.equipe).filter(Boolean))]
  const maj = (y: Partial<Membre>) => regler({ ...x, ...y })
  const erreurHeure = x.a <= x.de ? "L'heure de fin doit être après le début." : ''
  const enregistrer = () => { essayer(true); if (!x.nom.trim() || erreurHeure) return
    agir(neuf ? `${x.nom.trim()} fait partie de l'équipe` : 'Fiche enregistrée', [{ col: 'membres', id: x.id, doc: { ...x, nom: x.nom.trim(), equipe: x.equipe.trim(), absences: vrai.absences } }])
    neuf ? remplacer('equipe') : editer(false) }

  if (edite) return <form noValidate onSubmit={e => { e.preventDefault(); enregistrer() }}>
    <Entete titre={neuf ? 'Ajouter une personne' : 'Modifier la fiche'} secours="equipe" />
    <Champ nom="Nom" erreur={essaye && !x.nom.trim() ? 'Donnez un nom.' : undefined}><input id="p-nom" value={x.nom} onChange={e => maj({ nom: e.target.value })} /></Champ>
    <Champ nom="Téléphone"><input id="p-tel" type="tel" value={x.tel} onChange={e => maj({ tel: e.target.value })} /></Champ>
    <Champ nom="Équipe"><input id="p-equipe" list="equipes" value={x.equipe} onChange={e => maj({ equipe: e.target.value })} /></Champ><datalist id="equipes">{equipes.map(e => <option key={e} value={e} />)}</datalist>
    <div className="champ"><span>Jours habituels</span><ChoixJours nom="Jours habituels" valeur={x.jours} changer={jours => maj({ jours })} /></div>
    <div className="moities"><Champ nom="Disponible de"><input id="p-de" type="time" value={x.de} onChange={e => maj({ de: e.target.value })} /></Champ>
      <Champ nom="Jusqu'à" erreur={essaye && erreurHeure ? erreurHeure : undefined}><input id="p-a" type="time" value={x.a} onChange={e => maj({ a: e.target.value })} /></Champ></div>
    <div className="barre-action fixe"><button className="btn fort">Enregistrer</button></div></form>

  if (!d.membres[id]) return <Entete titre="Personne introuvable" secours="equipe" />
  const ms = Object.values(d.missions).filter(m => m.date >= auj && m.affectes.includes(id) && m.etape !== 'annulee').sort(R.parHeure).slice(0, 8)
  const touchees = abs.du && abs.au >= abs.du ? R.missionsTouchees(d, id, abs.du, abs.au) : []
  const futures = R.missionsTouchees(d, id, auj, '9999')
  return <><Entete titre={vrai.nom} sous={vrai.equipe} secours="equipe"><button className="btn" onClick={() => { regler(vrai); editer(true) }}>Modifier</button></Entete>
    <Contact tel={vrai.tel} nom={vrai.nom} />
    <div className="deux"><div><section><h2>Disponibilités</h2>
      <p>{SEMAINE.filter(j => vrai.jours.includes(j)).map(j => JOURS_COURTS[j]).join(', ') || 'Aucun jour'}, de {heureFr(vrai.de)} à {heureFr(vrai.a)}</p>
      {vrai.absences.filter(a => a.au >= auj).map((a, i) => <div className="personne-haut" key={i}><span>Congé {a.du === a.au ? `le ${dateCourte(a.du)}` : `du ${dateCourte(a.du)} au ${dateCourte(a.au)}`}{a.motif && `, ${a.motif.toLowerCase()}`}</span>
        <button className="lien" onClick={() => agir('Congé retiré', [{ col: 'membres', id, doc: { ...vrai, absences: vrai.absences.filter(b => b !== a) } }])}>Retirer</button></div>)}
      <button className="btn large" onClick={() => ouvrir('absence')}>Ajouter une absence</button></section>
      <Acces x={vrai} />
      <button className="btn danger" onClick={() => ouvrir('retirer')}>Retirer de l'équipe</button></div>
      <section><h2>Prochaines missions</h2>{ms.length ? <div className="liste">{ms.map(m => <LigneMission key={m.id} d={d} m={m} t={t} chez date={dateCourte(m.date)} />)}</div> : <p className="doux">Aucune mission prévue.</p>}</section></div>
    {volet === 'absence' && <Volet titre={`Absence de ${vrai.nom}`} fermer={() => ouvrir(null)}>
      <div className="moities"><Champ nom="Du"><input type="date" min={auj} value={abs.du} onChange={e => reglerAbs({ ...abs, du: e.target.value, au: abs.au < e.target.value ? e.target.value : abs.au })} /></Champ>
        <Champ nom="Au"><input type="date" min={abs.du} value={abs.au} onChange={e => reglerAbs({ ...abs, au: e.target.value })} /></Champ></div>
      <Champ nom="Raison (facultatif)"><input value={abs.motif} onChange={e => reglerAbs({ ...abs, motif: e.target.value })} /></Champ>
      {touchees.length > 0 && <div className="encadre"><b>{touchees.length} mission{touchees.length > 1 ? 's' : ''} à réaffecter</b><ul>{touchees.slice(0, 5).map(m => <li key={m.id}>{R.clientDe(d, m).nom}, {dateCourte(m.date)} à {heureFr(m.debut)}</li>)}{touchees.length > 5 && <li>et {touchees.length - 5} de plus</li>}</ul></div>}
      <button className="btn fort large" disabled={!abs.du || abs.au < abs.du} onClick={() => { agir(touchees.length ? `Absence notée, ${touchees.length} à réaffecter` : 'Absence notée', R.poserAbsence(d, id, abs.du, abs.au, abs.motif.trim(), maintenant())); ouvrir(null) }}>Enregistrer l'absence</button></Volet>}
    {volet === 'retirer' && <Volet titre={`Retirer ${vrai.nom} ?`} fermer={() => ouvrir(null)}>
      <p>{futures.length ? `${futures.length} mission${futures.length > 1 ? 's passent' : ' passe'} dans « À affecter ».` : 'Aucune mission à venir n’est concernée.'} Les missions déjà faites restent.</p>
      <button className="btn danger large" onClick={() => { const lot = R.poserAbsence(d, id, auj, plusJours(auj, 3650), '', maintenant()).filter(e => e.col === 'missions')
        const forfaits = Object.values(d.forfaits).filter(f => f.habituels.includes(id)).map(f => ({ col: 'forfaits' as const, id: f.id, doc: { ...f, habituels: f.habituels.filter(h => h !== id) } }))
        agir(`${vrai.nom} ne fait plus partie de l'équipe`, [...lot, ...forfaits, { col: 'membres', id, doc: null }]); retour('equipe') }}>Retirer de l'équipe</button></Volet>}
  </>
}

/** Donne ou retire à une personne l'accès à ses missions sur son téléphone. */
function Acces({ x }: { x: Membre }) {
  const s = useSession(), lien = useLiens().filter(l => l.membreId === x.id).sort((a, b) => b.a - a.a)[0]
  const [url, regler] = useState(''), [attente, attendre] = useState(false), [couper, demander] = useState(false)
  if (s.phase === 'exemple') return <section><h2>Son application</h2><p className="doux">Voyez ce que {x.nom} voit sur son téléphone, et répondez à sa place pour essayer.</p>
    <button className="btn large" onClick={() => { voirComme(x.id); aller('missions') }}>Voir son écran</button></section>
  if (s.phase !== 'compte') return null
  const inviter = async () => {
    if (!navigator.onLine) return dire('Il faut du réseau pour créer une invitation.')
    attendre(true)
    try { regler(`${location.origin}/#rejoindre-${await (await import('../firebase-membres')).creerInvitation(s.compte, x)}`) }
    catch (e) { console.error(e); dire("L'invitation n'a pas pu être créée. Réessayez.") }
    attendre(false)
  }
  const texte = `Bonjour, rejoignez mon équipe sur ${APP_NAME} pour voir vos missions et répondre : ${url}`
  return <section><h2>Son application</h2>
    {lien ? <><p>{x.nom} reçoit ses missions dans {APP_NAME}.<br /><span className="doux">Compte : {[lien.nom, lien.email].filter(Boolean).join(', ')}</span></p><button className="btn suite" onClick={() => demander(true)}>Couper l'accès</button></>
      : <><p>Envoyez un lien à {x.nom} pour qu'elle ou il réponde depuis son téléphone.</p><button className="btn fort large" disabled={attente} onClick={inviter}>{attente ? 'Un instant…' : `Inviter ${x.nom}`}</button></>}
    {url && !lien && <Volet titre={`Inviter ${x.nom}`} fermer={() => regler('')}>
      <p>Ce lien est pour {x.nom} seulement. Il sert une fois et dure sept jours.</p>
      <input readOnly aria-label="Lien d'invitation" value={url} onFocus={e => e.target.select()} />
      <div className="trois">{x.tel && <a className="btn fort" target="_blank" rel="noopener" href={`https://wa.me/${R.telInternational(x.tel)}?text=${encodeURIComponent(texte)}`}><Icone n="message" />Envoyer par WhatsApp</a>}
        <button className="btn" onClick={() => navigator.clipboard.writeText(url).then(() => dire('Lien copié'), () => dire('Copiez le lien à la main.'))}>Copier le lien</button></div></Volet>}
    {couper && lien && <Volet titre={`Couper l'accès de ${x.nom} ?`} fermer={() => demander(false)}><p>{x.nom} ne verra plus ses missions dans l'application. Sa fiche et son planning restent chez vous.</p>
      <button className="btn danger large" onClick={async () => { try { await (await import('../firebase-membres')).couperLien(lien.id); dire('Accès coupé') } catch (e) { console.error(e); dire("Ça n'a pas marché. Réessayez.") } demander(false) }}>Couper l'accès</button></Volet>}</section>
}
