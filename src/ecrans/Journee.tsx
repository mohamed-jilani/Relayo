import { dateLongue, heureFr, jourSemaine, minutes, versHeure } from '../dates'
import { aujourdhui, useSession } from '../magasin'
import { absentLe, alertes, clientDe, etat, manque, nomDe, NOM_ETAT, parHeure } from '../regles'
import type { Donnees, Mission } from '../types'
import { aller, Icone, LigneMission } from '../ui'
import { quand } from '../dates'

export function Journee({ d, t }: { d: Donnees; t: number }) {
  const auj = aujourdhui(), exemple = useSession().phase === 'exemple'
  const du = Object.values(d.missions).filter(m => m.date === auj).sort(parHeure)
  const al = alertes(d, t)
  const vives = du.filter(m => m.etape !== 'annulee')
  return <>
    <section className="bandeau">
      <div className="bandeau-haut"><h1>{dateLongue(auj)}</h1>
        <button className="rond" aria-label="Réglages" onClick={() => aller('reglages')}><Icone n="reglages" /></button></div>
      {vives.length ? <Frise d={d} ms={vives} t={t} /> : <p className="vide-clair">Aucune mission aujourd'hui.</p>}
      <Libres d={d} ms={vives} auj={auj} />
      {exemple && <p className="mention">Données d'exemple. L'heure de départ est fixée à 10 h 20.</p>}
    </section>
    {!Object.keys(d.missions).length ? <Debut d={d} /> : <div className="deux">
      <section><h2>{al.length ? `${al.length} à régler` : 'Rien à régler'}</h2>
        {!al.length && <p className="doux">Toutes les missions des sept prochains jours ont quelqu'un.</p>}
        <div className="liste">{al.map(a => <button key={a.mission.id} className={'alerte' + (a.urgent ? ' urgent' : '')} onClick={() => aller(`${a.vers}-${a.mission.id}`)}>
          <span className="ligne-texte"><b>{a.titre}</b><span>{clientDe(d, a.mission).nom}, {quand(a.mission.date, auj)} à {heureFr(a.mission.debut)}</span></span>
          <span className="alerte-action">{a.action}<Icone n="suite" /></span>
        </button>)}</div></section>
      <section><h2>{du.length ? `${du.length} mission${du.length > 1 ? 's' : ''} aujourd'hui` : 'Missions du jour'}</h2>
        {du.length ? <div className="liste">{du.map(m => <LigneMission key={m.id} d={d} m={m} t={t} />)}</div>
          : <button className="btn fort" onClick={() => aller('nouvelle')}>Créer une mission</button>}</section>
    </div>}
  </>
}

/** Un compte neuf : les trois premières choses à faire. */
function Debut({ d }: { d: Donnees }) {
  const etapes = [
    { fait: Object.keys(d.membres).length > 0, titre: 'Ajoutez votre équipe', texte: 'Nom, téléphone et jours de travail', vers: 'membre-nouveau' },
    { fait: Object.keys(d.clients).length > 0, titre: 'Ajoutez un client', texte: 'Adresse, codes, clés et tâches', vers: 'client-nouveau' },
    { fait: false, titre: 'Créez une mission', texte: 'Une seule fois ou chaque semaine', vers: 'nouvelle' },
  ]
  return <section><h2>Pour commencer</h2><div className="liste">{etapes.map(e => <button className="ligne" key={e.vers} onClick={() => aller(e.vers)}>
    <span className="ligne-texte"><b>{e.titre}</b><span>{e.fait ? 'Fait' : e.texte}</span></span><Icone n={e.fait ? 'coche' : 'suite'} /></button>)}</div>
    <p className="doux">Vous travaillez dans l'équipe de quelqu'un ? Demandez-lui votre lien d'invitation, puis ouvrez-le sur ce téléphone.</p></section>
}

/** Qui est où, heure par heure. Les missions sans personne passent en premier. */
function Frise({ d, ms, t }: { d: Donnees; ms: Mission[]; t: number }) {
  const h0 = Math.min(8, ...ms.map(m => Math.floor(minutes(m.debut) / 60)))
  const h1 = Math.max(18, ...ms.map(m => Math.ceil(minutes(m.fin) / 60)))
  const x = (min: number) => (min - h0 * 60) / ((h1 - h0) * 60) * 100
  const min = minutes(versHeure(new Date(t)))
  const gens = [...new Set(ms.flatMap(m => m.affectes))]
  const trous = ms.filter(m => manque(m))
  // Deux missions sans personne au même moment : une rangée chacune.
  const rangs: Mission[][] = []
  for (const m of trous) (rangs.find(r => r.every(o => o.fin <= m.debut || m.fin <= o.debut)) ?? rangs[rangs.push([]) - 1]).push(m)
  const lignes = [
    ...rangs.map((r, i) => ({ cle: 'trou' + i, nom: i ? '' : 'À trouver', ms: r, trou: true })),
    ...gens.map(g => ({ cle: g, nom: nomDe(d, g), ms: ms.filter(m => m.affectes.includes(g)), trou: false })),
  ]
  const pas = h1 - h0 > 12 ? 3 : 2
  const reperes = Array.from({ length: Math.floor((h1 - h0) / pas) + 1 }, (_, i) => h0 + i * pas).filter(h => h < h1)
  return <div className="frise">
    <div className="frise-ligne frise-heures" aria-hidden="true"><span /><div className="piste">{reperes.map(h => <i key={h} style={{ left: x(h * 60) + '%' }}>{h} h</i>)}</div></div>
    {lignes.map(l => <div className="frise-ligne" key={l.cle}><span className="frise-nom">{l.nom}</span>
      <div className="piste">{reperes.map(h => <u key={h} style={{ left: x(h * 60) + '%' }} />)}
        {l.ms.map(m => { const e = etat(m, t); const c = clientDe(d, m).nom
          return <button key={m.id} className={'barre ' + (l.trou ? 'trou' : e)} style={{ left: x(minutes(m.debut)) + '%', width: x(minutes(m.fin)) - x(minutes(m.debut)) + '%' }}
            aria-label={`${c}, ${heureFr(m.debut)} à ${heureFr(m.fin)}, ${l.trou ? 'il manque quelqu’un' : NOM_ETAT[e]}`} title={c}
            onClick={() => aller((l.trou && e === 'a_affecter' ? 'choisir-' : 'mission-') + m.id)}><span className="nom">{c}</span><span className="h">{heureFr(m.debut)}</span></button> })}
      </div></div>)}
    {min > h0 * 60 && min < h1 * 60 && <div className="frise-ligne frise-maintenant" aria-hidden="true"><span /><div className="piste"><i style={{ left: x(min) + '%' }} /></div></div>}
  </div>
}

function Libres({ d, ms, auj }: { d: Donnees; ms: Mission[]; auj: string }) {
  const l = Object.values(d.membres).filter(x => x.jours.includes(jourSemaine(auj)) && !absentLe(x, auj) && !ms.some(m => m.affectes.includes(x.id)))
  return l.length ? <p className="libres">Sans mission aujourd'hui : <b>{l.map(x => x.nom).join(', ')}</b></p> : null
}
