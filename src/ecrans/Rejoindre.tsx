import { useEffect, useState } from 'react'
import { APP_NAME } from '../config'
import { changerEspace, connecterGoogle, seDeconnecter } from '../magasin'
import type { Compte } from '../firebase'
import type { Invitation } from '../partage'

/** La page qui s'ouvre avec le lien d'invitation. */
export function Rejoindre({ compte, code }: { compte?: Compte; code: string }) {
  const [inv, regler] = useState<Invitation | null | 'erreur' | undefined>(), [attente, attendre] = useState(false), [erreur, dire] = useState('')
  useEffect(() => { if (compte) import('../firebase-membres').then(fb => fb.lireInvitation(code)).then(regler, e => { console.error(e); regler('erreur') }) }, [compte, code])

  const entrer = async () => { attendre(true); dire(await connecterGoogle()); attendre(false) }
  const accepter = async (i: Invitation) => {
    attendre(true); dire('')
    try { await (await import('../firebase-membres')).rejoindre(compte!, i); changerEspace(compte!, 'membre') }
    catch (e) { console.error(e); attendre(false); dire("Ça n'a pas marché. Vérifiez le réseau, puis réessayez.") }
  }
  const cadre = (titre: string, contenu: React.ReactNode) => <main className="rejoindre"><b className="r-marque">{APP_NAME}</b><h1>{titre}</h1>{contenu}{erreur && <p className="encadre" role="alert">{erreur}</p>}</main>

  if (!compte) return cadre('Vous êtes invité·e dans une équipe', <>
    <p>Vous verrez vos missions ici, avec l'adresse et les tâches. Vous répondrez en un geste et vous noterez vos absences.</p>
    <button className="btn fort large" disabled={attente} onClick={entrer}>{attente ? 'Connexion…' : 'Continuer avec Google'}</button></>)
  if (inv === undefined) return <p className="attente" role="status">Chargement…</p>
  if (inv === 'erreur') return cadre("L'invitation ne s'ouvre pas", <><p>Vérifiez le réseau, puis réessayez.</p><button className="btn fort large" onClick={() => location.reload()}>Réessayer</button></>)
  const ouvrir = <button className="btn fort large" onClick={() => changerEspace(compte, 'membre')}>Ouvrir {APP_NAME}</button>
  if (inv?.utilisePar === compte.uid) return cadre("Vous êtes déjà dans l'équipe", ouvrir)
  if (inv?.espace === compte.uid) return cadre('Ce lien est pour un membre de votre équipe', <><p>Envoyez-le à {inv.nom}. Vous êtes connecté·e avec votre compte de chef·fe d'équipe.</p>
    <button className="btn fort large" onClick={() => changerEspace(compte, 'chef')}>Revenir à mon planning</button></>)
  if (!inv || inv.utilisePar || inv.expire < Date.now()) return cadre("Ce lien n'est plus valable", <><p>Un lien sert une seule fois et dure sept jours. Demandez-en un nouveau à votre chef·fe d'équipe.</p>{ouvrir}</>)
  return cadre(`${inv.cheffe} vous invite`, <>
    <p>Vous rejoignez son équipe sous le nom <b>{inv.nom}</b>.</p>
    <p className="doux">Vous êtes connecté·e avec {compte.email}. {inv.cheffe} verra ce nom et cette adresse e-mail.</p>
    <button className="btn fort large" disabled={attente} onClick={() => accepter(inv)}>{attente ? 'Un instant…' : "Rejoindre l'équipe"}</button>
    <button className="btn large" onClick={() => void seDeconnecter(true)}>Ce n'est pas mon compte</button></>)
}
