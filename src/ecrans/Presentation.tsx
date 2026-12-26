import { useEffect, useRef, useState } from 'react'
import { APP_NAME } from '../config'
import { APERCU, connecterGoogle, essayerExemples } from '../magasin'
import { Icone } from '../ui'
import { etape, Vitre } from '../vitre'

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Presentation() {
  const [erreur, dire] = useState(''), [attente, attendre] = useState(false)
  const entrer = async () => {
    if (APERCU) return dire("Dans cet aperçu, la connexion est coupée. Elle marche sur le vrai site.")
    attendre(true); dire(''); dire(await connecterGoogle()); attendre(false)
  }
  const boutons = <div className="p-boutons">
    <button className="btn fort" disabled={attente} onClick={entrer}>{attente ? 'Connexion…' : 'Se connecter avec Google'}</button>
    <button className="btn" onClick={essayerExemples}>Essayer avec des exemples</button>
  </div>
  return <div className="presentation">
    <Scene boutons={boutons} entrer={entrer} />
    <section className="p-bande"><div>
      <div className="p-texte"><h2>Quelqu'un ne vient pas ?</h2><p>{APP_NAME} montre qui est libre à cette heure, et pourquoi les autres ne le sont pas. La mission garde ses consignes et les tâches déjà faites : seule la personne change.</p></div>
      <div className="liste">{[['Sofia M.', 'Libre, déjà venue 3 fois', true], ['Karima B.', 'Déjà en mission de 14 h à 17 h', false], ['Lucie T.', 'En congé ce jour', false]].map(([n, r, ok]) =>
        <div key={String(n)} className={'candidat' + (ok ? ' p-choisi' : ' p-pris')}><span className="p-rond">{ok && <Icone n="coche" />}</span><span className="ligne-texte"><b>{n}</b><span>{r}</span></span></div>)}</div>
    </div></section>
    <section className="p-bande p-eau"><div>
      <div className="p-mois" role="img" aria-label="Cinq semaines de passages le lundi, le mercredi et le vendredi. Un seul est à réaffecter.">
        {Array.from({ length: 35 }, (_, i) => <i key={i} className={[0, 2, 4].includes(i % 7) ? (i === 16 ? 'trou' : 'passage') : ''} />)}</div>
      <div className="p-texte"><h2>Un forfait se prépare une seule fois</h2><p>Choisissez les jours, l'heure et la personne habituelle. Les passages des cinq semaines à venir se placent tout seuls. Si une date change, le reste ne bouge pas.</p></div>
    </div></section>
    <section className="p-bande"><div>
      <div className="p-texte"><h2>Le code de la porte reste dans l'application</h2><p>{APP_NAME} prépare le message à envoyer sur WhatsApp : l'heure, l'adresse et les tâches. Jamais le code, ni l'endroit où sont les clés.</p></div>
      <div className="p-message"><p>Votre mission est confirmée.<br />Lundi, de 13 h à 16 h<br />Studio Lumière, 27 quai Exemple<br />Tâches : sols, bureaux, sanitaires</p></div>
    </div></section>
    <section className="p-fin"><div><h2>Préparez la journée de demain</h2>{boutons}<p className="mention">Les noms et les missions de cette page sont des exemples.</p></div></section>
    {erreur && <div className="p-erreur" role="alert"><span>{erreur}</span><button aria-label="Fermer" onClick={() => dire('')}><Icone n="fermer" /></button></div>}
  </div>
}

/** La vitre : la page descend, la raclette nettoie, puis Sofia reprend la mission d'Awa. */
function Scene({ boutons, entrer }: { boutons: React.ReactNode; entrer: () => void }) {
  const piste = useRef<HTMLElement>(null), cadre = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null)
  const lame = useRef<HTMLDivElement>(null), titre = useRef<HTMLDivElement>(null), suite1 = useRef<HTMLParagraphElement>(null), suite2 = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const el = cadre.current!, fixe = calme(), v = new Vitre(toile.current!, fixe)
    let p = 0, avant = 0, boucle = 0, visible = true, geste = 0, vivant = true
    const mesurer = () => {
      v.taille(el.clientWidth, el.clientHeight)
      const c = el.getBoundingClientRect(), a = titre.current!.getBoundingClientRect()
      v.abri = new DOMRect(a.x - c.x - 14, a.y - c.y - 14, a.width + 28, a.height + 28)
    }
    const montrer = (x: HTMLElement | null, o: number, y = 0) => { if (x) { x.style.opacity = String(o); x.style.transform = `translateY(${y}px)`; x.style.visibility = o < .02 ? 'hidden' : 'visible' } }
    const tour = (t: number) => {
      boucle = requestAnimationFrame(tour)
      const dt = avant ? (t - avant) / 1000 : 0.016; avant = t
      const r = piste.current!.getBoundingClientRect(), course = r.height - el.clientHeight
      const but = course > 0 ? Math.max(0, Math.min(1, -r.top / course)) : 0
      p += (but - p) * (1 - Math.exp(-dt * 9))
      if (Math.abs(but - p) < .0005) p = but
      const h = el.clientHeight, s = etape(p, .08, .46), y = s * (h + 60)
      // Un premier geste montre qu'on peut essuyer.
      if (!fixe && geste < 1 && p < .02) {
        geste = Math.min(1, geste + dt / 1.5)
        const g = geste * geste * (3 - 2 * geste), l = el.clientWidth
        v.essuyer(l * (.3 + .62 * g), h * (.24 + .1 * Math.sin(g * 5)), l < 900 ? 38 : 64)
        if (geste === 1) v.lever()
      }
      v.image(dt, y, etape(p, .6, .8))
      lame.current!.style.transform = `translateY(${y}px)`
      lame.current!.style.visibility = s > 0 && s < 1 ? 'visible' : 'hidden'
      const depart = etape(p, .02, .1)
      montrer(titre.current, 1 - depart, -24 * depart)
      montrer(suite1.current, etape(p, .44, .52) * (1 - etape(p, .62, .68)), 0)
      montrer(suite2.current, etape(p, .76, .84), 0)
    }
    const regler = () => { cancelAnimationFrame(boucle); avant = 0; if (visible && !document.hidden) boucle = requestAnimationFrame(tour) }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; regler() })
    // La barre d'adresse du téléphone change la hauteur sans arrêt : on ne redessine que si la largeur change, ou beaucoup la hauteur.
    let l0 = 0, h0 = 0
    const ro = new ResizeObserver(() => { if (el.clientWidth !== l0 || Math.abs(el.clientHeight - h0) > 90) { l0 = el.clientWidth; h0 = el.clientHeight; mesurer() } })
    const bouger = (e: PointerEvent) => {
      if ((e.target as Element).closest('button')) return v.lever()
      geste = 1
      const c = el.getBoundingClientRect(); v.essuyer(e.clientX - c.x, e.clientY - c.y, e.buttons && e.pointerType === 'mouse' ? 64 : 42)
    }
    const lever = () => v.lever()
    el.addEventListener('pointermove', bouger); el.addEventListener('pointerdown', lever); el.addEventListener('pointerleave', lever); el.addEventListener('pointercancel', lever)
    document.addEventListener('visibilitychange', regler)
    io.observe(piste.current!); ro.observe(el); regler()
    void document.fonts?.load("650 16px 'Figtree Variable'").then(() => { if (vivant) mesurer() })
    return () => { vivant = false; cancelAnimationFrame(boucle); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', regler) }
  }, [])

  return <section className="p-piste" ref={piste}><div className="p-cadre" ref={cadre}>
    <canvas ref={toile} aria-hidden="true" />
    <div className="p-lame" ref={lame} aria-hidden="true"><i /><b /></div>
    <header><b>{APP_NAME}</b><button className="btn" onClick={entrer}>Se connecter</button></header>
    <div className="p-titre" ref={titre}><h1>La journée de votre équipe, enfin claire</h1>
      <p>Planifiez les missions de ménage, voyez qui est où, et remplacez une personne absente sans tout recommencer.</p>{boutons}</div>
    <p className="p-suite" ref={suite1}>13 h : Awa ne peut pas venir.</p>
    <p className="p-suite" ref={suite2}>Sofia prend le relais. Rien n'est à ressaisir.</p>
  </div></section>
}
