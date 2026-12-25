import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { JOURS_COURTS, SEMAINE } from './dates'
import { ecrire, lire } from './magasin'
import { clientDe, etat, manque, NOM_ETAT, nomDe, telInternational, type Etat } from './regles'
import type { Donnees, Ecriture, Mission } from './types'

// ——— Navigation : un nom simple après « # », pour que le bouton retour du téléphone marche ———

let pas = 0
const abo = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(abo, () => decodeURIComponent(location.hash.slice(1)) || 'journee')
export const aller = (r: string) => { pas++; location.hash = r }
export const remplacer = (r: string) => location.replace('#' + r)
export const retour = (secours = 'journee') => { if (pas > 0) { pas--; history.back() } else remplacer(secours) }

// ——— Message en bas d'écran, avec « Annuler » ———

let bulle: { texte: string; inverse?: Ecriture[]; n: number } | null = null
const abB = new Set<() => void>()
const montrer = (b: typeof bulle) => { bulle = b; abB.forEach(f => f()) }
export const dire = (texte: string) => montrer({ texte, n: Date.now() })

/** Écrit, dit ce qui s'est passé et permet de revenir en arrière. */
export function agir(texte: string, lot: Ecriture[]) {
  const d = lire()
  const inverse = lot.map(e => ({ col: e.col, id: e.id, doc: d[e.col][e.id] ?? null }) as Ecriture)
  ecrire(lot)
  montrer({ texte, inverse, n: Date.now() })
}
export const agirMission = (texte: string, m: Mission) => agir(texte, [{ col: 'missions', id: m.id, doc: m }])

export function Bulle() {
  const b = useSyncExternalStore(f => { abB.add(f); return () => abB.delete(f) }, () => bulle)
  useEffect(() => { if (!b) return; const i = setTimeout(() => montrer(null), 6000); return () => clearTimeout(i) }, [b])
  return <div className="bulle-zone" role="status">{b && <div className="bulle" key={b.n}>
    <span>{b.texte}</span>
    {b.inverse && <button onClick={() => { ecrire(b.inverse!); montrer(null) }}>Annuler</button>}
  </div>}</div>
}

// ——— Icônes ———

const TRACES = {
  jour: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  calendrier: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  plus: 'M12 5v14M5 12h14',
  equipe: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.3M18 14.6c2.1.8 3.5 2.8 3.5 5.4',
  client: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  retour: 'M15 5l-7 7 7 7',
  suite: 'M9 5l7 7-7 7',
  tel: 'M5 4h4l1.5 5-2.3 1.5a12 12 0 0 0 5.3 5.3L15 13.500l5 1.500v4c0 .6-.4 1-1 1A15 15 0 0 1 4 5c0-.6.4-1 1-1Z',
  message: 'M4 5h16v11H9l-5 4V5Z',
  cle: 'M8 15a4 4 0 1 0 0-.01M11 12l9-9M16 7l3 3',
  lieu: 'M12 21s7-6.2 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  reglages: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  coche: 'M5 12.500l4.500 4.500L19 7.500',
  fermer: 'M6 6l12 12M18 6 6 18',
  chercher: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 20 20',
}
export const Icone = ({ n }: { n: keyof typeof TRACES }) =>
  <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACES[n]} /></svg>

// ——— Petits éléments ———

export const Pastille = ({ e }: { e: Etat }) => <span className={'pastille ' + e}>{NOM_ETAT[e]}</span>

export function Entete({ titre, sous, secours, children }: { titre: string; sous?: ReactNode; secours?: string; children?: ReactNode }) {
  return <header className={'entete' + (secours ? ' avec-retour' : '')}>
    {secours && <button className="rond" aria-label="Retour" onClick={() => retour(secours)}><Icone n="retour" /></button>}
    <div className="entete-texte"><h1>{titre}</h1>{sous && <p>{sous}</p>}</div>
    {children}
  </header>
}

export function LigneMission({ d, m, t, date, chez }: { d: Donnees; m: Mission; t: number; date?: string; chez?: boolean }) {
  const c = clientDe(d, m), e = etat(m, t), n = manque(m)
  const qui = m.affectes.map(x => nomDe(d, x)).join(', ')
  return <button className="ligne" onClick={() => aller('mission-' + m.id)}>
    <span className="ligne-heure"><span>{m.debut}</span><small>{m.fin}</small></span>
    <span className="ligne-texte"><b>{date && !chez ? date : c.nom}</b><span>{date && chez ? date : qui || (e === 'annulee' ? c.ville : 'Personne')}{qui && !chez && n > 0 && e !== 'annulee' ? `, il manque ${n}` : ''}</span></span>
    <Pastille e={e} />
  </button>
}

export const Contact = ({ tel, texte, nom }: { tel: string; texte?: string; nom: string }) => tel ? <div className="contact">
  <a className="btn" href={'tel:' + tel.replace(/\s/g, '')} aria-label={`Appeler ${nom} au ${tel}`}><Icone n="tel" />{tel}</a>
  <a className="btn" target="_blank" rel="noopener" aria-label={`Écrire à ${nom} sur WhatsApp`}
    href={`https://wa.me/${telInternational(tel)}${texte ? '?text=' + encodeURIComponent(texte) : ''}`}><Icone n="message" />WhatsApp</a>
</div> : null

export function Volet({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { r.current?.showModal() }, [])
  return <dialog ref={r} aria-label={titre} onClose={fermer} onClick={e => { if (e.target === r.current) fermer() }}>
    <div className="volet"><div className="volet-haut"><h2>{titre}</h2>
      <button className="rond" aria-label="Fermer" onClick={fermer}><Icone n="fermer" /></button></div>{children}</div>
  </dialog>
}

export const Champ = ({ nom, aide, erreur, children }: { nom: string; aide?: string; erreur?: string; children: ReactNode }) =>
  <label className="champ"><span>{nom}</span>{children}{erreur ? <em role="alert">{erreur}</em> : aide && <small>{aide}</small>}</label>

export function ChoixJours({ valeur, changer, nom }: { valeur: number[]; changer: (j: number[]) => void; nom: string }) {
  return <div className="jours" role="group" aria-label={nom}>{SEMAINE.map(j =>
    <button type="button" key={j} aria-pressed={valeur.includes(j)}
      onClick={() => changer(valeur.includes(j) ? valeur.filter(x => x !== j) : [...valeur, j])}>{JOURS_COURTS[j]}</button>)}</div>
}

export function ListeTaches({ valeur, changer }: { valeur: string[]; changer: (t: string[]) => void }) {
  const [txt, regler] = useState('')
  const ajouter = () => { const x = txt.trim(); if (x && !valeur.includes(x)) changer([...valeur, x]); regler('') }
  return <div className="champ"><span id="titre-taches">Tâches</span>
    {valeur.length > 0 && <div className="puces">{valeur.map(x =>
      <button type="button" key={x} aria-label={`Retirer ${x}`} onClick={() => changer(valeur.filter(y => y !== x))}>{x}<Icone n="fermer" /></button>)}</div>}
    <div className="cote"><input aria-labelledby="titre-taches" placeholder="Ex. : vitres" value={txt} onChange={e => regler(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ajouter() } }} />
      <button type="button" className="btn" onClick={ajouter}>Ajouter</button></div></div>
}

