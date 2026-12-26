import '@fontsource-variable/figtree'
import './styles.css'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './config'
import { Calendrier } from './ecrans/Calendrier'
import { Choisir } from './ecrans/Choisir'
import { Clients, FicheClient } from './ecrans/Clients'
import { Equipe, FicheMembre } from './ecrans/Equipe'
import { FormMission } from './ecrans/FormMission'
import { Journee } from './ecrans/Journee'
import { Mission } from './ecrans/Mission'
import { connecterGoogle, demarrer, essayerExemples, quitterExemples, reprendreExemples, seDeconnecter, signaler, useDonnees, useHeure, useSession } from './magasin'
import { aller, Bulle, dire, Entete, Icone, useRoute, Volet } from './ui'

const APERCU = import.meta.env.MODE === 'apercu'
const MENU = [['journee', 'Journée', 'jour'], ['calendrier', 'Calendrier', 'calendrier'], ['nouvelle', 'Créer', 'plus'], ['equipe', 'Équipe', 'equipe'], ['clients', 'Clients', 'client']] as const

function Reglages() {
  const [volet, ouvrir] = useState<null | 'depart' | 'sortir'>(null), [attente, attendre] = useState(false)
  const s = useSession(), fermer = () => ouvrir(null)
  return <><Entete titre="Réglages" secours="journee" />
    {s.phase === 'compte' && <section><h2>Votre compte</h2><p>{s.compte.nom}<br /><span className="doux">{s.compte.email}</span></p>
      <p>Vos données sont enregistrées en ligne. Vous seul·e pouvez les voir depuis l'application.</p>
      <button className="btn" onClick={() => navigator.onLine ? ouvrir('sortir') : dire('Attendez le retour du réseau pour vous déconnecter.')}>Se déconnecter</button></section>}
    {s.phase === 'exemple' && <section><h2>Données d'exemple</h2><p>Tout ce que vous essayez reste dans ce navigateur. Personne d'autre ne le voit et aucun message ne part.</p>
      <button className="btn" onClick={() => ouvrir('depart')}>Revenir aux exemples du départ</button>
      {!APERCU && <button className="btn fort" onClick={quitterExemples}>Utiliser mon compte Google</button>}</section>}
    {volet === 'depart' && <Volet titre="Revenir au départ ?" fermer={fermer}><p>Les missions, personnes et clients que vous avez ajoutés seront effacés.</p>
      <button className="btn danger large" onClick={() => { reprendreExemples(); fermer(); dire('Exemples remis au départ'); aller('journee') }}>Tout remettre au départ</button></Volet>}
    {volet === 'sortir' && <Volet titre="Se déconnecter ?" fermer={fermer}><p>Vos données restent en ligne. Elles sont effacées de ce téléphone.</p>
      <button className="btn fort large" disabled={attente} onClick={() => { attendre(true); seDeconnecter().catch(() => { attendre(false); dire("La déconnexion n'a pas marché. Réessayez.") }) }}>{attente ? 'Un instant…' : 'Se déconnecter'}</button></Volet>}</>
}

function Accueil() {
  const [erreur, direErreur] = useState(''), [attente, attendre] = useState(false)
  return <div className="accueil"><div className="accueil-haut" aria-hidden="true"><i /><i /><i /><i /></div>
    <div className="accueil-bas"><h1>{APP_NAME}</h1><p>Organisez les missions de votre équipe, et remplacez une personne absente en quelques secondes.</p>
      <button className="btn fort large" disabled={attente} onClick={async () => { attendre(true); direErreur(''); direErreur(await connecterGoogle()); attendre(false) }}>{attente ? 'Connexion…' : 'Se connecter avec Google'}</button>
      {erreur && <p className="encadre" role="alert">{erreur}</p>}
      <button className="btn large" onClick={essayerExemples}>Essayer avec des exemples</button></div></div>
}

function Ecran({ route }: { route: string }) {
  const d = useDonnees(), t = useHeure()
  const i = route.indexOf('-'), nom = i < 0 ? route : route.slice(0, i), id = i < 0 ? '' : route.slice(i + 1)
  const m = d.missions[id]
  switch (nom) {
    case 'calendrier': return <Calendrier d={d} t={t} />
    case 'equipe': return <Equipe d={d} />
    case 'clients': return <Clients d={d} />
    case 'reglages': return <Reglages />
    case 'nouvelle': return <FormMission d={d} date={id || undefined} />
    case 'membre': return <FicheMembre d={d} id={id} t={t} />
    case 'client': return <FicheClient d={d} id={id} t={t} />
    case 'mission': if (m) return <Mission d={d} m={m} t={t} />; break
    case 'choisir': if (m) return <Choisir d={d} m={m} />; break
    case 'modifier': if (m) return <FormMission d={d} mission={m} />; break
    case 'forfait': if (d.forfaits[id]) return <FormMission d={d} forfait={d.forfaits[id]} />; break
    case 'journee': return <Journee d={d} t={t} />
  }
  return <><Entete titre="Introuvable" secours="journee" /><p>Cette fiche n'existe plus.</p></>
}

function App() {
  const s = useSession()
  if (s.phase === 'accueil') return <Accueil />
  if (s.phase === 'chargement') return <p className="attente" role="status">Chargement…</p>
  if (s.phase === 'erreur') return <div className="attente"><p>{s.texte}</p><button className="btn fort" onClick={() => location.reload()}>Réessayer</button></div>
  return <Cadre />
}

function Cadre() {
  const route = useRoute(), base = route.split('-')[0]
  useEffect(() => { scrollTo(0, 0) }, [route])
  const onglet = ({ client: 'clients', forfait: 'clients', membre: 'equipe', mission: 'journee', choisir: 'journee', modifier: 'journee', reglages: 'journee' } as Record<string, string>)[base] ?? base
  return <><main key={route} className={base}><Ecran route={route} /></main>
    <nav aria-label="Menu principal"><b className="marque">{APP_NAME}</b>{MENU.map(([r, nom, ic]) =>
      <a key={r} href={'#' + r} className={r} aria-current={onglet === r ? 'page' : undefined} onClick={e => { e.preventDefault(); if (route !== r) aller(r) }}><Icone n={ic} /><span>{nom}</span></a>)}</nav>
    <Bulle /></>
}

signaler.echec = dire
void demarrer()
createRoot(document.getElementById('root')!).render(<App />)
