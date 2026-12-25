import { useState } from 'react'
import { dateLongue, deJour, JOURS_COURTS, jourSemaine, lundiDe, nomMois, plusJours, SEMAINE, versJour } from '../dates'
import { aujourdhui } from '../magasin'
import { etat, parHeure } from '../regles'
import type { Donnees, Jour } from '../types'
import { aller, Entete, Icone, LigneMission } from '../ui'

export function Calendrier({ d, t }: { d: Donnees; t: number }) {
  const auj = aujourdhui()
  const [vue, reglerVue] = useState<'semaine' | 'mois'>('semaine')
  const [jour, reglerJour] = useState<Jour>(auj)
  const mois = jour.slice(0, 7)
  const debut = vue === 'semaine' ? lundiDe(jour) : lundiDe(mois + '-01')
  const jours = Array.from({ length: vue === 'semaine' ? 7 : 42 }, (_, i) => plusJours(debut, i))
  if (vue === 'mois' && jours[35].slice(0, 7) !== mois) jours.length = 35
  const parJour = new Map<Jour, typeof tous>()
  const tous = Object.values(d.missions).sort(parHeure)
  for (const m of tous) parJour.set(m.date, [...(parJour.get(m.date) ?? []), m])

  const bouger = (n: number) => {
    if (vue === 'semaine') return reglerJour(plusJours(jour, n * 7))
    const x = deJour(mois + '-01'); x.setMonth(x.getMonth() + n); reglerJour(versJour(x))
  }
  const liste = parJour.get(jour) ?? []
  return <>
    <Entete titre="Calendrier"><div className="bascule" role="group" aria-label="Affichage">
      {(['semaine', 'mois'] as const).map(v => <button key={v} aria-pressed={vue === v} onClick={() => reglerVue(v)}>{v === 'semaine' ? 'Semaine' : 'Mois'}</button>)}</div></Entete>
    <div className="cal-nav"><button className="rond" aria-label="Avant" onClick={() => bouger(-1)}><Icone n="retour" /></button>
      <b>{nomMois(jour)}</b>
      <button className="rond" aria-label="Après" onClick={() => bouger(1)}><Icone n="suite" /></button>
      {jour !== auj && <button className="btn" onClick={() => reglerJour(auj)}>Aujourd'hui</button>}</div>
    <div className={'cal ' + vue}>
      {vue === 'mois' && SEMAINE.map(j => <span key={j} className="cal-tete">{JOURS_COURTS[j]}</span>)}
      {jours.map(j => { const ms = (parJour.get(j) ?? []).filter(m => m.etape !== 'annulee'), trous = ms.filter(m => etat(m, t) === 'a_affecter').length
        return <button key={j} className={(j === auj ? 'auj ' : '') + (vue === 'mois' && j.slice(0, 7) !== mois ? 'hors' : '')} aria-pressed={j === jour}
          aria-label={`${dateLongue(j)}, ${ms.length} mission${ms.length > 1 ? 's' : ''}${trous ? `, ${trous} à affecter` : ''}`} onClick={() => reglerJour(j)}>
          {vue === 'semaine' && <small>{JOURS_COURTS[jourSemaine(j)]}</small>}<b>{Number(j.slice(8))}</b>
          <span className="points">{ms.slice(0, 4).map(m => <i key={m.id} className={etat(m, t)} />)}</span></button> })}
    </div>
    <section><h2 className="majuscule">{dateLongue(jour)}</h2>
      {liste.length ? <div className="liste">{liste.map(m => <LigneMission key={m.id} d={d} m={m} t={t} />)}</div> : <p className="doux">Aucune mission ce jour.</p>}
      <button className="btn suite" onClick={() => aller('nouvelle-' + jour)}><Icone n="plus" />Ajouter une mission ce jour</button></section>
  </>
}
