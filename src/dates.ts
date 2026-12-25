import type { Heure, Jour } from './types'

const p2 = (n: number) => String(n).padStart(2, '0')

export const versJour = (d: Date): Jour => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const versHeure = (d: Date): Heure => `${p2(d.getHours())}:${p2(d.getMinutes())}`
/** Midi local : aucun changement d'heure ne fait glisser la date. */
export const deJour = (j: Jour) => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d, 12) }
export const plusJours = (j: Jour, n: number): Jour => { const d = deJour(j); d.setDate(d.getDate() + n); return versJour(d) }
export const jourSemaine = (j: Jour) => deJour(j).getDay()
export const lundiDe = (j: Jour) => plusJours(j, -((jourSemaine(j) + 6) % 7))
export const minutes = (h: Heure) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }
export const deMinutes = (n: number): Heure => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`

export const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
/** Les jours dans l'ordre français, du lundi au dimanche. */
export const SEMAINE = [1, 2, 3, 4, 5, 6, 0]

const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('fr-FR', o); return (j: Jour) => f.format(deJour(j)) }
export const dateLongue = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
export const dateCourte = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
export const nomMois = fmt({ month: 'long', year: 'numeric' })

/** Espace insécable : « 10 h » ne se coupe jamais en fin de ligne. */
const INSEC = '\u00a0'
export const heureFr = (h: Heure) => { const [a, b] = h.split(':'); return `${Number(a)}${INSEC}h${b === '00' ? '' : INSEC + b}` }
export const plage = (m: { debut: Heure; fin: Heure }) => `${heureFr(m.debut)}${INSEC}–${INSEC}${heureFr(m.fin)}`
export function quand(j: Jour, aujourdhui: Jour) {
  if (j === aujourdhui) return "aujourd'hui"
  if (j === plusJours(aujourdhui, 1)) return 'demain'
  if (j === plusJours(aujourdhui, -1)) return 'hier'
  return dateCourte(j)
}
export const duree = (min: number) => min < 60 ? `${min}${INSEC}min` : `${Math.floor(min / 60)}${INSEC}h${min % 60 ? INSEC + p2(min % 60) : ''}`
