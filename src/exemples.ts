/** Des données inventées pour essayer l'application. Numéros réservés à la fiction (06 39 98). */
import { deJour, jourSemaine, plusJours } from './dates'
import { completerForfaits } from './regles'
import type { Client, Demande, Donnees, Forfait, Jour, Membre, Mission } from './types'

/** Dans l'exemple, il est toujours 10 h 20 à l'ouverture : la journée est en cours. */
export const HEURE_EXEMPLE = '10:20'

export function exemples(auj: Jour): Donnees {
  const demain = plusJours(auj, 1), jA = jourSemaine(auj), jD = jourSemaine(demain)
  const a = (h: number, m = 0, j = auj) => { const d = deJour(j); d.setHours(h, m); return d.getTime() }
  const jours = (...x: number[]) => [...new Set([jA, jD, ...x])]

  const membres: Membre[] = [
    ['karima', 'Karima B.', '01', 'Équipe Centre', jours(1, 2, 3, 4, 5), '07:00', '19:00'],
    ['sofia', 'Sofia M.', '02', 'Équipe Centre', jours(1, 2, 4, 5), '08:00', '17:00'],
    ['awa', 'Awa D.', '03', 'Équipe Centre', jours(1, 2, 3, 4, 5, 6), '08:00', '20:00'],
    ['ines', 'Inès R.', '04', 'Équipe Est', jours(2, 3, 4, 5), '12:00', '20:00'],
    ['lucie', 'Lucie T.', '05', 'Équipe Est', jours(1, 3, 5), '08:00', '18:00'],
    ['mehdi', 'Mehdi K.', '06', 'Équipe Est', jours(1, 2, 3, 4, 5, 6), '13:00', '21:00'],
  ].map(([id, nom, n, equipe, j, de, fin]) => ({ id, nom, tel: `06 39 98 00 ${n}`, equipe, jours: j, de, a: fin, absences: [] }) as Membre)
  membres[4].absences = [{ du: auj, au: auj, motif: 'Enfant malade' }]

  const bureau = ['Sols', 'Bureaux et tables', 'Sanitaires', 'Poubelles'], maison = ['Cuisine', 'Salle de bain', 'Sols', 'Poussière']
  const clients: Client[] = [
    { id: 'morel', nom: 'Cabinet Morel', tel: '06 39 98 01 01', adresse: '12 rue Exemple', ville: 'Lyon 2e', acces: 'Portail 1470, puis B26', cles: 'Accueil, tiroir du haut', consignes: "Ne pas déplacer les dossiers sur les bureaux.", taches: bureau },
    { id: 'girard', nom: 'Mme Girard', tel: '06 39 98 01 02', adresse: '4 allée Modèle', ville: 'Villeurbanne', acces: 'Code 38A5', cles: 'Elle est sur place', consignes: 'Le chat ne doit pas sortir.', taches: [...maison, 'Repassage'] },
    { id: 'lumiere', nom: 'Studio Lumière', tel: '06 39 98 01 03', adresse: '27 quai Exemple', ville: 'Lyon 7e', acces: 'Interphone Studio', cles: 'Boîte à clés, code 9051', consignes: '', taches: bureau },
    { id: 'croix', nom: 'Appartement Croix-Rousse', tel: '06 39 98 01 04', adresse: '8 montée Modèle', ville: 'Lyon 4e', acces: 'Code 77B1, 3e étage', cles: 'Boîte à clés, code 2264', consignes: 'Laisser deux serviettes par lit.', taches: ['Draps et lits', 'Cuisine', 'Salle de bain', 'Sols', 'Poubelles'] },
    { id: 'petit', nom: 'M. et Mme Petit', tel: '06 39 98 01 05', adresse: '15 rue Modèle', ville: 'Bron', acces: 'Code 60C2', cles: 'Chez le gardien', consignes: '', taches: maison },
    { id: 'tilleuls', nom: 'Résidence Les Tilleuls', tel: '06 39 98 01 06', adresse: '2 place Exemple', ville: 'Lyon 8e', acces: 'Badge', cles: 'Badge confié à Mehdi', consignes: 'Commencer par le bâtiment B.', taches: ['Halls', 'Escaliers', 'Local poubelles'] },
  ]
  const forfaits: Forfait[] = [
    { id: 'fmorel', clientId: 'morel', jours: [...new Set([jA, (jA + 2) % 7, (jA + 4) % 7])], debut: '08:00', fin: '10:00', besoin: 1, habituels: ['karima'], taches: bureau, depuis: auj },
    { id: 'fgirard', clientId: 'girard', jours: [jA], debut: '09:00', fin: '12:00', besoin: 1, habituels: ['sofia'], taches: [...maison, 'Repassage'], depuis: auj },
    { id: 'ftilleuls', clientId: 'tilleuls', jours: [...new Set([jA, (jA + 3) % 7])], debut: '17:00', fin: '19:00', besoin: 1, habituels: ['mehdi'], taches: ['Halls', 'Escaliers', 'Local poubelles'], depuis: auj },
  ]
  const parId = <T extends { id: string }>(l: T[]) => Object.fromEntries(l.map(x => [x.id, x]))
  const d: Donnees = { membres: parId(membres), clients: parId(clients), forfaits: parId(forfaits), missions: {} }
  for (const e of completerForfaits(d, a(7))) d.missions[e.id] = e.doc as Mission

  const attente = (membreId: string, t: number, reponse: Demande['reponse'] = 'attente'): Demande => ({ membreId, reponse, envoyeeA: t })
  const ajout = (id: string, clientId: string, date: Jour, debut: string, fin: string, x: Partial<Mission> = {}) => {
    d.missions[id] = {
      id, clientId, date, debut, fin, besoin: 1, taches: d.clients[clientId].taches.map(nom => ({ nom, faite: false })), note: '',
      etape: 'ouverte', affectes: [], demandes: [], histoire: [{ a: a(18, 0, plusJours(auj, -1)), texte: 'Mission créée' }], ...x,
    }
  }
  const morel = d.missions[`fmorel-${auj}`], girard = d.missions[`fgirard-${auj}`]
  Object.assign(morel, { etape: 'terminee', debutReel: '08:02', finReelle: '10:10', taches: morel.taches.map(x => ({ ...x, faite: true })) })
  morel.histoire.push({ a: a(8, 2), texte: 'Mission commencée' }, { a: a(10, 10), texte: 'Mission terminée à 10 h 10' })
  Object.assign(girard, { etape: 'encours', debutReel: '09:04', taches: girard.taches.map((x, i) => ({ ...x, faite: i < 2 })) })
  girard.histoire.push({ a: a(9, 4), texte: 'Mission commencée' })

  ajout('mlumiere', 'lumiere', auj, '10:00', '12:00', { affectes: ['awa'] })
  ajout('mcroix', 'croix', auj, '14:00', '17:00', { besoin: 2, affectes: ['karima'], demandes: [attente('ines', a(9, 50))], note: 'Départ des voyageurs à 13 h.' })
  ajout('mpetit', 'petit', auj, '15:00', '17:00', {
    demandes: [attente('lucie', a(8, 40), 'refuse')],
    histoire: [{ a: a(18, 0, plusJours(auj, -1)), texte: 'Mission créée' }, { a: a(8, 40), texte: 'Lucie T. remplacé·e : absence' }],
  })
  ajout('mdemain1', 'croix', demain, '10:00', '12:00', { affectes: ['sofia'] })
  ajout('mdemain2', 'lumiere', demain, '14:00', '16:00', { demandes: [attente('awa', a(9, 15), 'accepte'), attente('ines', a(9, 15), 'accepte'), attente('mehdi', a(9, 15), 'refuse')] })
  ajout('mj4', 'petit', plusJours(auj, 4), '09:00', '11:00')
  return d
}
