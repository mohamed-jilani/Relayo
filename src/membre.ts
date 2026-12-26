/** L'état de l'espace membre : une personne peut travailler pour plusieurs chefs d'équipe. */
import { useMemo, useSyncExternalStore } from 'react'
import { ecrire, lire, maintenant, nouvelId, useDonnees, useHeure, useSession } from './magasin'
import { appliquerSignal, avecSignaux, codesDes, vuesPour, type Partage, type Profil, type Secret, type Signal } from './partage'
import type { EquipeRecue } from './firebase-membres'

export interface Equipe extends EquipeRecue { espace: string }
export type Fiche = Partage & { espace: string; cheffe: string; envoi?: boolean; parti?: boolean }

let equipes: Record<string, Equipe> = {}
let arrets: (() => void)[] = []
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach(f => f())
const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }

export async function ouvrirEquipes(uid: string, espaces: string[]) {
  const fb = await import('./firebase-membres')
  fermerEquipes()
  arrets = espaces.map(e => fb.suivreEquipe(e, uid, x => { equipes = { ...equipes, [e]: { ...x, espace: e } }; prevenir() }))
}
export function fermerEquipes() { arrets.forEach(f => f()); arrets = []; equipes = {}; prevenir() }

const EXEMPLE = 'exemple'
/** Les équipes de la personne. Dans les exemples, elles sortent du même planning que l'espace chef d'équipe. */
export function useEquipes(): Equipe[] {
  const s = useSession(), d = useDonnees(), t = useHeure(), reelles = useSyncExternalStore(suivre, () => equipes)
  const id = s.phase === 'exemple' ? s.membre : undefined
  return useMemo(() => {
    if (!id) return Object.values(reelles)
    const v = vuesPour(d, { [id]: id }, "Votre chef·fe d'équipe", t)
    return [{ espace: EXEMPLE, profil: v.profils[id] ?? null, partages: Object.values(v.partages), signaux: [] }]
  }, [id, d, t, reelles])
}

export const fichesDe = (l: Equipe[]): Fiche[] => l.flatMap(e => e.partages.map(p => ({ ...avecSignaux(p, e.signaux), espace: e.espace, cheffe: e.profil?.cheffe ?? '' })))
  .filter(f => !f.parti).sort((a, b) => (a.date + a.debut).localeCompare(b.date + b.debut))

/** Le profil affiché tout de suite, avec les changements pas encore reçus par la cheffe. */
export function profilDe(e: Equipe): Profil | null {
  if (!e.profil) return null
  return [...e.signaux].sort((a, b) => a.a - b.a).reduce<Profil>((p, s) => {
    if (s.type === 'dispo') return { ...p, jours: s.jours ?? p.jours, de: s.de ?? p.de, a: s.jusqua ?? p.a }
    if (s.type === 'absence' && s.du && s.au) return { ...p, absences: [...p.absences, { du: s.du, au: s.au, motif: s.texte }] }
    if (s.type === 'absence_retiree') return { ...p, absences: p.absences.filter(x => x.du !== s.du || x.au !== s.au) }
    return p
  }, e.profil)
}

type Contenu = Omit<Signal, 'id' | 'compte' | 'a'>
export const signaler = { echec: (_: string) => {} }

export function envoyer(espace: string, compte: string, s: Contenu) {
  const a = maintenant()
  if (espace === EXEMPLE) return ecrire(appliquerSignal(lire(), compte, { ...s, id: 'exemple', compte, a }, a))
  // Cocher plusieurs tâches de suite ne garde que le dernier état.
  const id = s.type === 'taches' ? `${compte}_taches_${s.missionId}` : `${compte}_${nouvelId('s')}`
  const signal: Signal = { ...s, id, compte, a }, e = equipes[espace]
  // Visible tout de suite : deux tâches cochées très vite se suivent sans s'effacer.
  if (e) { equipes = { ...equipes, [espace]: { ...e, signaux: [...e.signaux.filter(x => x.id !== id), signal] } }; prevenir() }
  void import('./firebase-membres').then(fb => fb.envoyerSignal(espace, signal))
    .catch(e => { console.error(e); signaler.echec("L'envoi n'a pas marché. Réessayez.") })
}

export async function codesDe(f: Fiche): Promise<Secret | null> {
  if (maintenant() < codesDes(f.date)) return null
  if (f.espace !== EXEMPLE) return (await import('./firebase-membres')).lireCodes(f.espace, f.id)
  return vuesPour(lire(), { [f.compte]: f.compte }, '', maintenant()).secrets[f.id] ?? null
}
