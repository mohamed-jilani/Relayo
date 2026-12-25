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
import { demarrer, reprendreExemples, useDonnees, useHeure } from './magasin'
import { aller, Bulle, dire, Entete, Icone, useRoute, Volet } from './ui'

const MENU = [['journee', 'Journée', 'jour'], ['calendrier', 'Calendrier', 'calendrier'], ['nouvelle', 'Créer', 'plus'], ['equipe', 'Équipe', 'equipe'], ['clients', 'Clients', 'client']] as const

function Reglages() {
  const [sur, demander] = useState(false)
  return <><Entete titre="Réglages" secours="journee" />
    <section><h2>Données d'exemple</h2><p>Tout ce que vous essayez reste dans ce navigateur. Personne d'autre ne le voit et aucun message ne part.</p>
      <button className="btn" onClick={() => demander(true)}>Revenir aux exemples du départ</button></section>
    {sur && <Volet titre="Revenir au départ ?" fermer={() => demander(false)}><p>Les missions, personnes et clients que vous avez ajoutés seront effacés.</p>
      <button className="btn danger large" onClick={() => { reprendreExemples(); demander(false); dire('Exemples remis au départ'); aller('journee') }}>Tout remettre au départ</button></Volet>}</>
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
  const route = useRoute(), base = route.split('-')[0]
  useEffect(() => { scrollTo(0, 0) }, [route])
  const onglet = ({ client: 'clients', forfait: 'clients', membre: 'equipe', mission: 'journee', choisir: 'journee', modifier: 'journee', reglages: 'journee' } as Record<string, string>)[base] ?? base
  return <><main key={route} className={base}><Ecran route={route} /></main>
    <nav aria-label="Menu principal"><b className="marque">{APP_NAME}</b>{MENU.map(([r, nom, ic]) =>
      <a key={r} href={'#' + r} className={r} aria-current={onglet === r ? 'page' : undefined} onClick={e => { e.preventDefault(); if (route !== r) aller(r) }}><Icone n={ic} /><span>{nom}</span></a>)}</nav>
    <Bulle /></>
}

demarrer()
createRoot(document.getElementById('root')!).render(<App />)
