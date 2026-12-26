import { useEffect, useMemo, useState } from 'react'
import { APP_NAME } from '../config'
import { dateCourte, dateLongue, heureFr, JOURS_COURTS, plage, plusJours, quand, SEMAINE, versHeure } from '../dates'
import { aujourdhui, changerEspace, maintenant, seDeconnecter, useDonnees, useHeure, useSession, voirComme } from '../magasin'
import { codesDe, envoyer, fichesDe, profilDe, useEquipes, type Equipe, type Fiche } from '../membre'
import { codesDes, type EtatPartage, type Profil, type Secret } from '../partage'
import { nomDe } from '../regles'
import { aller, Bulle, Champ, ChoixJours, dire, Entete, Icone, useRoute, Volet } from '../ui'

const NOMS: Record<EtatPartage, string> = { demande: 'À répondre', accepte: 'Réponse envoyée', prise: 'Déjà prise', confirmee: 'Confirmée', encours: 'En cours', terminee: 'Terminée', validee: 'Validée', annulee: 'Annulée' }
const COULEURS: Record<EtatPartage, string> = { demande: 'proposee', accepte: 'proposee', prise: 'annulee', confirmee: 'confirmee', encours: 'encours', terminee: 'validee', validee: 'validee', annulee: 'annulee' }
const MENU = [['missions', 'Missions', 'jour'], ['dispos', 'Disponibilités', 'calendrier'], ['compte', 'Compte', 'reglages']] as const
const EMPECHEMENTS = ['Malade', 'Imprévu', 'Problème de transport', 'Je dois arrêter en cours de mission']
const PROBLEMES = ["Je n'arrive pas à entrer", "Il manque du matériel", "Quelque chose est cassé", 'Je serai en retard']

const Etat = ({ f }: { f: Fiche }) => <span className={'pastille ' + COULEURS[f.etat]}>{NOMS[f.etat]}</span>
const ACTIVES: EtatPartage[] = ['accepte', 'confirmee', 'encours']
const conflit = (l: Fiche[], f: Fiche) => l.find(o => o !== f && ACTIVES.includes(o.etat) && o.date === f.date && o.debut < f.fin && f.debut < o.fin)

export function EspaceMembre() {
  const s = useSession(), equipes = useEquipes(), fiches = useMemo(() => fichesDe(equipes), [equipes])
  const t = useHeure(), route = useRoute(), i = route.indexOf('-'), nom = i < 0 ? route : route.slice(0, i), id = i < 0 ? '' : route.slice(i + 1)
  useEffect(() => { scrollTo(0, 0) }, [route])
  const d = useDonnees(), compte = s.phase === 'membre' ? s.compte.uid : s.phase === 'exemple' ? s.membre! : ''
  const fiche = fiches.find(f => f.id === id), page = nom === 'fiche' || nom === 'dispos' || nom === 'compte' ? nom : 'missions'
  return <>{s.phase === 'exemple' && <div className="vu-par"><span>Vous voyez l'écran de <b>{nomDe(d, compte)}</b></span><button onClick={() => { voirComme(); aller('membre-' + compte) }}>Revenir à l'espace chef</button></div>}
    <main key={route} className="membre-page">{!equipes.length ? <p role="status">Chargement…</p>
      : page === 'fiche' ? fiche ? <UneMission f={fiche} t={t} compte={compte} fiches={fiches} /> : <><Entete titre="Mission retirée" secours="missions" /><p>Cette mission n'est plus dans votre planning.</p></>
      : page === 'dispos' ? <Dispos equipes={equipes} compte={compte} fiches={fiches} /> : page === 'compte' ? <Compte equipes={equipes} /> : <Missions fiches={fiches} equipes={equipes} compte={compte} />}</main>
    <nav className="trois-onglets" aria-label="Menu principal"><b className="marque">{APP_NAME}</b>{MENU.map(([r, n, ic]) => <a key={r} href={'#' + r} aria-current={page === r || (page === 'fiche' && r === 'missions') ? 'page' : undefined}
      onClick={e => { e.preventDefault(); if (route !== r) aller(r) }}><Icone n={ic} /><span>{n}</span></a>)}</nav>
    <Bulle /></>
}

// ——— Mes missions ———

function Missions({ fiches, equipes, compte }: { fiches: Fiche[]; equipes: Equipe[]; compte: string }) {
  const auj = aujourdhui(), plusieurs = equipes.length > 1
  const prenom = (equipes.find(e => e.profil)?.profil?.nom ?? '').split(' ')[0]
  const demandes = fiches.filter(f => f.etat === 'demande' && f.date >= auj)
  const reste = fiches.filter(f => f.etat !== 'demande')
  const vivantes = reste.filter(f => f.date >= auj && !['prise', 'validee', 'terminee'].includes(f.etat) || f.date < auj && f.etat === 'encours')
  const duJour = vivantes.filter(f => f.date <= auj), apres = vivantes.filter(f => f.date > auj)
  const passees = reste.filter(f => !vivantes.includes(f) && (f.etat !== 'prise' || f.date >= auj)).reverse()
  if (equipes.every(e => !e.profil)) return <><Entete titre={equipes.every(e => e.ferme) ? "Vous n'êtes plus dans cette équipe" : 'Presque prêt'} />
    <p>{equipes.every(e => e.ferme) ? "Demandez un nouveau lien à votre chef·fe d'équipe si c'est une erreur." : `Vos missions s'afficheront dès que votre chef·fe d'équipe ouvrira ${APP_NAME}.`}</p></>
  return <><Entete titre={prenom ? `Bonjour ${prenom}` : 'Mes missions'} sous={dateLongue(auj)} />
    {demandes.length > 0 && <section><h2>{demandes.length > 1 ? `${demandes.length} missions attendent votre réponse` : 'Une mission attend votre réponse'}</h2>
      {demandes.map(f => <Demande key={f.id} f={f} compte={compte} fiches={fiches} plusieurs={plusieurs} />)}</section>}
    <section><h2>Aujourd'hui</h2>{duJour.length ? <Liste l={duJour} plusieurs={plusieurs} /> : <p className="doux">Aucune mission aujourd'hui.</p>}</section>
    {[...new Set(apres.map(f => f.date))].map(j => <section key={j}><h2 className="majuscule">{j === plusJours(auj, 1) ? 'demain' : dateLongue(j)}</h2><Liste l={apres.filter(f => f.date === j)} plusieurs={plusieurs} /></section>)}
    {passees.length > 0 && <section><h2>Les sept derniers jours</h2><Liste l={passees} plusieurs={plusieurs} dates /></section>}</>
}

const Liste = ({ l, plusieurs, dates }: { l: Fiche[]; plusieurs: boolean; dates?: boolean }) => <div className="liste">{l.map(f =>
  <button className="ligne" key={f.id} onClick={() => aller('fiche-' + f.id)}>
    <span className="ligne-heure"><span>{f.debut}</span><small>{f.fin}</small></span>
    <span className="ligne-texte"><b>{f.client ?? f.ville}</b><span>{[dates && dateCourte(f.date), f.client && f.ville, plusieurs && f.cheffe].filter(Boolean).join(', ')}</span></span><Etat f={f} /></button>)}</div>

function repondre(f: Fiche, compte: string, oui: boolean) {
  envoyer(f.espace, compte, { type: oui ? 'accepte' : 'refuse', missionId: f.missionId })
  dire(oui ? 'Vous avez accepté' : 'Vous avez refusé')
}

function Demande({ f, compte, fiches, plusieurs }: { f: Fiche; compte: string; fiches: Fiche[]; plusieurs: boolean }) {
  const c = conflit(fiches, f)
  return <article className="demande">
    {f.aReconfirmer && <p><b>La date ou l'heure a changé.</b> Confirmez de nouveau.</p>}
    <h3><span className="majuscule">{quand(f.date, aujourdhui())}</span>, {plage(f)}</h3>
    <p>{f.ville}{plusieurs && `, pour ${f.cheffe}`}</p>
    {f.taches.length > 0 && <p className="doux">{f.taches.map(x => x.nom).join(', ')}</p>}
    {c && <p className="encadre">Vous avez déjà une mission de {heureFr(c.debut)} à {heureFr(c.fin)}.</p>}
    <div className="trois"><button className="btn fort" onClick={() => repondre(f, compte, true)}>J'accepte</button>
      <button className="btn" onClick={() => repondre(f, compte, false)}>Je ne peux pas</button></div>
  </article>
}

// ——— Une mission ———

function UneMission({ f, t, compte, fiches }: { f: Fiche; t: number; compte: string; fiches: Fiche[] }) {
  const [volet, ouvrir] = useState<null | 'finir' | 'probleme' | 'desister'>(null), [txt, regler] = useState('')
  const auj = aujourdhui(), fermer = () => { ouvrir(null); regler('') }
  const dedans = f.etat === 'confirmee' || f.etat === 'encours', faites = f.taches.filter(x => x.faite)
  const signal = (s: Parameters<typeof envoyer>[2], mot: string) => { envoyer(f.espace, compte, { ...s, missionId: f.missionId }); if (mot) dire(mot); fermer() }
  const cocher = (nom: string) => signal({ type: 'taches', faites: f.taches.filter(x => x.nom === nom ? !x.faite : x.faite).map(x => x.nom) }, '')
  return <><Entete titre={f.client ?? f.ville} sous={`${dateLongue(f.date)}, ${plage(f)}`} secours="missions" />
    <div className="etat-ligne"><Etat f={f} />{f.envoi && f.etat !== 'accepte' && <span className="doux">Envoi à votre chef·fe d'équipe…</span>}</div>
    {f.etat === 'demande' && <Demande f={f} compte={compte} fiches={fiches} plusieurs={false} />}
    {f.etat === 'accepte' && <p>Vous avez accepté. L'adresse s'affichera ici quand votre chef·fe d'équipe aura confirmé.</p>}
    {f.etat === 'prise' && <p>Une autre personne fait cette mission. Vous n'avez rien à faire.</p>}
    {f.etat === 'annulee' && <p>Cette mission est annulée. Vous n'avez pas à y aller.</p>}
    {f.correction && <p className="encadre">À refaire : {f.correction}</p>}
    {f.probleme && <p className="encadre">Problème signalé : {f.probleme}</p>}
    <div className="deux"><div>
      {f.adresse && f.etat !== 'annulee' && <section><h2>Sur place</h2><dl>
        <dt><Icone n="lieu" />Adresse</dt><dd>{f.adresse} <a target="_blank" rel="noopener" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.adresse)}>Voir la carte</a></dd>
        {f.codes && <Codes f={f} t={t} />}
        {f.consignes && <><dt><Icone n="message" />Consignes</dt><dd className="lignes">{f.consignes}</dd></>}
        {f.avec && <><dt><Icone n="equipe" />Avec vous</dt><dd>{f.avec}</dd></>}</dl></section>}
      {f.taches.length > 0 && f.etat !== 'annulee' && f.etat !== 'prise' && <section><h2>{dedans || f.etat === 'terminee' ? `Tâches, ${faites.length} sur ${f.taches.length}` : 'Tâches'}</h2>
        {f.etat === 'encours' ? <div className="coches">{f.taches.map(x => <label key={x.nom}><input type="checkbox" checked={x.faite} onChange={() => cocher(x.nom)} />{x.nom}</label>)}</div>
          : <><ul className="taches-lues">{f.taches.map(x => <li key={x.nom}>{x.nom}{x.faite && <Icone n="coche" />}</li>)}</ul>{f.etat === 'confirmee' && <p className="doux">Vous les cocherez une fois la mission commencée.</p>}</>}</section>}
    </div><div>
      {dedans && <section>
        {f.etat === 'confirmee' && f.date <= auj && <button className="btn fort large haut" onClick={() => signal({ type: 'commence' }, 'Mission commencée')}>Je commence</button>}
        {f.etat === 'encours' && <button className="btn fort large haut" onClick={() => { regler(versHeure(new Date(maintenant()))); ouvrir('finir') }}>J'ai terminé</button>}
        <button className="btn large" onClick={() => ouvrir('probleme')}>Signaler un problème</button>
        <button className="btn danger" onClick={() => ouvrir('desister')}>{f.etat === 'encours' ? 'Je dois arrêter' : 'Je ne peux plus venir'}</button></section>}
    </div></div>
    {volet === 'finir' && <Volet titre="Mission terminée ?" fermer={fermer}>
      {faites.length < f.taches.length && <p className="encadre">Pas encore coché : {f.taches.filter(x => !x.faite).map(x => x.nom).join(', ')}.</p>}
      <Champ nom="Terminée à"><input type="time" value={txt} onChange={e => regler(e.target.value)} /></Champ>
      <button className="btn fort large" disabled={!txt} onClick={() => signal({ type: 'termine', heure: txt, faites: faites.map(x => x.nom) }, 'Merci, mission terminée')}>Confirmer la fin</button></Volet>}
    {volet === 'probleme' && <Volet titre="Quel est le problème ?" fermer={fermer}>
      <div className="pile">{PROBLEMES.map(x => <button key={x} className="btn" onClick={() => signal({ type: 'probleme', texte: x }, 'Problème signalé')}>{x}</button>)}</div>
      <Champ nom="Autre chose"><textarea rows={2} maxLength={300} value={txt} onChange={e => regler(e.target.value)} /></Champ>
      <button className="btn fort large" disabled={!txt.trim()} onClick={() => signal({ type: 'probleme', texte: txt.trim() }, 'Problème signalé')}>Envoyer</button>
      <p className="doux">Si c'est urgent, appelez aussi votre chef·fe d'équipe.</p></Volet>}
    {volet === 'desister' && <Volet titre="Vous ne pouvez pas faire cette mission ?" fermer={fermer}>
      <p>Elle sortira de votre planning et votre chef·fe d'équipe cherchera quelqu'un d'autre. Quelle est la raison ?</p>
      <div className="pile">{EMPECHEMENTS.filter((_, i) => i < 3 || f.etat === 'encours').map(x => <button key={x} className="btn" onClick={() => signal({ type: 'desiste', texte: x.toLowerCase(), faites: faites.map(y => y.nom) }, "C'est noté")}>{x}</button>)}</div>
      {f.date === auj && <p className="doux">La mission est aujourd'hui : appelez aussi votre chef·fe d'équipe.</p>}</Volet>}</>
}

function Codes({ f, t }: { f: Fiche; t: number }) {
  const [s, regler] = useState<Secret | null | 'erreur' | undefined>(), [vu, voir] = useState(false)
  const ouvert = t >= codesDes(f.date)
  // Lus dès l'ouverture de la fiche : ils restent lisibles ensuite sans réseau, dans la cage d'escalier.
  useEffect(() => { if (ouvert) codesDe(f).then(regler, () => regler('erreur')) }, [ouvert, f.id])
  return <><dt><Icone n="cle" />Accès et clés</dt><dd>{!ouvert ? `Visibles à partir du ${dateCourte(plusJours(f.date, -1))}`
    : !vu ? <button className="lien" onClick={() => voir(true)}>Afficher les codes</button>
    : s === undefined ? 'Chargement…' : s === null || s === 'erreur' ? "Les codes ne s'ouvrent pas. Vérifiez le réseau ou appelez votre chef·fe d'équipe." : <>{s.acces || 'Pas de code'}<br />{s.cles || 'Pas de clé'}</>}</dd></>
}

// ——— Mes disponibilités ———

function Dispos({ equipes, compte, fiches }: { equipes: Equipe[]; compte: string; fiches: Fiche[] }) {
  const p = equipes.map(profilDe).find(Boolean), auj = aujourdhui()
  const [edite, editer] = useState<Profil | null>(null), [volet, ouvrir] = useState(false), [abs, reglerAbs] = useState({ du: auj, au: auj, motif: '' })
  if (!p) return <Entete titre="Mes disponibilités" sous="Elles s'afficheront bientôt." />
  // La même disponibilité vaut pour toutes ses équipes.
  const tous = (s: Parameters<typeof envoyer>[2]) => equipes.filter(e => e.profil).forEach(e => envoyer(e.espace, compte, s))
  const touchees = fiches.filter(f => (f.etat === 'confirmee' || f.etat === 'accepte') && f.date >= abs.du && f.date <= abs.au)
  return <><Entete titre="Mes disponibilités" />
    <section><h2>Semaine habituelle</h2>{edite ? <form className="encart" onSubmit={e => { e.preventDefault(); tous({ type: 'dispo', jours: edite.jours, de: edite.de, jusqua: edite.a }); editer(null); dire('Disponibilités enregistrées') }}>
      <ChoixJours nom="Jours habituels" valeur={edite.jours} changer={jours => editer({ ...edite, jours })} />
      <div className="moities"><Champ nom="De"><input type="time" value={edite.de} onChange={e => editer({ ...edite, de: e.target.value })} /></Champ><Champ nom="Jusqu'à" erreur={edite.a <= edite.de ? 'Après le début.' : undefined}><input type="time" value={edite.a} onChange={e => editer({ ...edite, a: e.target.value })} /></Champ></div>
      <div className="trois"><button className="btn fort" disabled={!edite.de || edite.a <= edite.de}>Enregistrer</button><button type="button" className="btn" onClick={() => editer(null)}>Annuler</button></div></form>
      : <><p>{SEMAINE.filter(j => p.jours.includes(j)).map(j => JOURS_COURTS[j]).join(', ') || 'Aucun jour'}, de {heureFr(p.de)} à {heureFr(p.a)}</p><button className="btn suite" onClick={() => editer(p)}>Modifier</button></>}</section>
    <section><h2>Absences</h2>{p.absences.filter(a => a.au >= auj).map(a => <div className="personne-haut" key={a.du + a.au}><span className="majuscule">{a.du === a.au ? dateCourte(a.du) : `${dateCourte(a.du)} au ${dateCourte(a.au)}`}{a.motif && `, ${a.motif.toLowerCase()}`}</span>
      <button className="lien" onClick={() => { tous({ type: 'absence_retiree', du: a.du, au: a.au }); dire('Absence retirée') }}>Retirer</button></div>)}
      {!p.absences.some(a => a.au >= auj) && <p className="doux">Aucune absence prévue.</p>}
      <button className="btn fort large" onClick={() => ouvrir(true)}>Ajouter une absence</button></section>
    {volet && <Volet titre="Je serai absent·e" fermer={() => ouvrir(false)}>
      <div className="moities"><Champ nom="Du"><input type="date" min={auj} value={abs.du} onChange={e => reglerAbs({ ...abs, du: e.target.value, au: abs.au < e.target.value ? e.target.value : abs.au })} /></Champ>
        <Champ nom="Au"><input type="date" min={abs.du} value={abs.au} onChange={e => reglerAbs({ ...abs, au: e.target.value })} /></Champ></div>
      <Champ nom="Raison (facultatif)"><input maxLength={200} value={abs.motif} onChange={e => reglerAbs({ ...abs, motif: e.target.value })} /></Champ>
      {touchees.length > 0 && <div className="encadre"><b>{touchees.length > 1 ? `Ces ${touchees.length} missions seront données` : 'Cette mission sera donnée'} à quelqu'un d'autre</b><ul>{touchees.slice(0, 5).map(f => <li key={f.id}>{f.client ?? f.ville}, {dateCourte(f.date)} à {heureFr(f.debut)}</li>)}</ul></div>}
      <button className="btn fort large" disabled={!abs.du || abs.au < abs.du} onClick={() => { tous({ type: 'absence', du: abs.du, au: abs.au, texte: abs.motif.trim() }); ouvrir(false); dire('Absence enregistrée') }}>Enregistrer l'absence</button></Volet>}</>
}

// ——— Compte ———

function Compte({ equipes }: { equipes: Equipe[] }) {
  const s = useSession(), [attente, attendre] = useState(false)
  const chefs = equipes.map(e => e.profil?.cheffe).filter(Boolean)
  return <><Entete titre="Mon compte" />
    {s.phase === 'membre' && <section><p>{s.compte.nom}<br /><span className="doux">{s.compte.email}</span></p></section>}
    {chefs.length > 0 && <section><h2>{chefs.length > 1 ? 'Mes équipes' : 'Mon équipe'}</h2>{chefs.map(c => <p key={c}>{s.phase === 'exemple' ? "L'équipe des exemples" : `L'équipe de ${c}`}</p>)}
      <p className="doux">Votre chef·fe d'équipe voit vos réponses, vos disponibilités et vos absences. {APP_NAME} ne suit pas votre position.</p></section>}
    {s.phase === 'membre' && <section><button className="btn suite" onClick={() => changerEspace(s.compte, 'chef')}>Je dirige aussi une équipe</button>
      <button className="btn suite" disabled={attente} onClick={() => { if (!navigator.onLine) return dire('Attendez le retour du réseau pour vous déconnecter.'); attendre(true); seDeconnecter().catch(() => { attendre(false); dire("La déconnexion n'a pas marché. Réessayez.") }) }}>{attente ? 'Un instant…' : 'Se déconnecter'}</button></section>}</>
}
