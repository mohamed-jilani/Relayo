/**
 * La vitre de la page de présentation : un planning derrière une buée qu'on essuie.
 * Tout est dessiné en 2D, sans image ni bibliothèque, pour rester léger sur un téléphone.
 */

const POLICE = "'Figtree Variable', system-ui, sans-serif"
const BLEU = '#0b5d63', CLAIR = '#cfeaec', VIF = '#ff8766', JAUNE = '#ffe27a'

const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** Avance douce de 0 à 1 quand v va de a à b. */
export const etape = (v: number, a: number, b: number) => { const t = borne((v - a) / (b - a)); return t * t * (3 - 2 * t) }

interface Barre { rang: number; de: number; a: number; nom: string; fond: string }
const RANGS = ['Karima', 'Sofia', 'Awa', 'Mehdi']
const BARRES: Barre[] = [
  { rang: 0, de: 8, a: 11, nom: 'Cabinet Morel', fond: '#6fb4b8' },
  { rang: 0, de: 14, a: 17, nom: 'Mme Roux', fond: CLAIR },
  { rang: 1, de: 8.5, a: 12, nom: 'Mme Girard', fond: '#fff' },
  { rang: 3, de: 15.5, a: 18.5, nom: 'Les Tilleuls', fond: CLAIR },
]
const RELAIS = { de: 13, a: 16, depuis: 2, vers: 1, nom: 'Studio Lumière' }

interface Goutte { x: number; y: number; r: number; v: number; pause: number }

export class Vitre {
  private ctx: CanvasRenderingContext2D
  private buee = document.createElement('canvas') // la vue embuée, dessinée une fois
  private masque = document.createElement('canvas') // opaque = encore embué
  private calque = document.createElement('canvas') // buée découpée par le masque
  private l = 1
  private h = 1
  private ech = 1
  private gouttes: Goutte[] = []
  private dernier: { x: number; y: number } | null = null
  private chemin = 0
  private temps = 0
  /** Zone où la buée reste, pour que le titre soit toujours lisible. */
  abri: DOMRect | null = null

  constructor(private toile: HTMLCanvasElement, private calme: boolean) {
    this.ctx = toile.getContext('2d')!
  }

  taille(l: number, h: number) {
    this.l = l; this.h = h
    this.ech = Math.min(devicePixelRatio || 1, 1.5)
    for (const c of [this.toile, this.buee, this.calque]) { c.width = Math.round(l * this.ech); c.height = Math.round(h * this.ech) }
    this.masque.width = Math.ceil(l / 3); this.masque.height = Math.ceil(h / 3)
    this.embuer()
    this.dessinerBuee()
  }

  embuer() {
    const m = this.masque.getContext('2d')!
    m.globalCompositeOperation = 'source-over'
    m.fillStyle = '#fff'
    m.fillRect(0, 0, this.masque.width, this.masque.height)
    this.gouttes = []
  }

  private dessinerBuee() {
    // Réduire puis agrandir donne un flou, sans filtre (Safari ne les a pas sur un canvas).
    const petit = document.createElement('canvas')
    petit.width = Math.max(8, Math.round(this.l / 26)); petit.height = Math.max(8, Math.round(this.h / 26))
    const p = petit.getContext('2d')!
    p.scale(petit.width / this.l, petit.height / this.h)
    this.scene(p, 0)
    const b = this.buee.getContext('2d')!
    b.setTransform(this.ech, 0, 0, this.ech, 0, 0)
    b.imageSmoothingQuality = 'high'
    b.drawImage(petit, 0, 0, this.l, this.h)
    b.fillStyle = 'rgba(226,238,237,.86)'
    b.fillRect(0, 0, this.l, this.h)
    for (let i = 0, n = Math.min(5200, this.l * this.h / 150); i < n; i++) {
      const x = Math.random() * this.l, y = Math.random() * this.h, r = .5 + Math.random() ** 4 * 3.2
      b.beginPath(); b.arc(x, y, r, 0, 7)
      b.fillStyle = `rgba(11,93,99,${.05 + Math.random() * .09})`; b.fill()
      b.beginPath(); b.arc(x - r * .25, y - r * .3, r * .55, 0, 7)
      b.fillStyle = 'rgba(255,255,255,.6)'; b.fill()
    }
  }

  /** Le planning. k va de 0 (Awa a la mission) à 1 (Sofia l'a reprise). */
  private scene(c: CanvasRenderingContext2D, k: number) {
    const { l, h } = this, large = l >= 900
    const marge = large ? Math.max(48, (l - 1180) / 2) : 16
    const haut = large ? h * .17 : h * .14, bas = large ? h * .68 : h * .62
    const colonne = large ? 130 : 66, x0 = marge + colonne, x1 = l - marge
    const pas = (bas - haut) / RANGS.length, epais = Math.min(pas * .74, 92)
    const x = (heure: number) => x0 + (heure - 8) / 11 * (x1 - x0)
    const milieu = (rang: number) => haut + pas * (rang + .5)
    const corps = large ? 19 : 14

    c.fillStyle = BLEU; c.fillRect(0, 0, l, h)
    c.textBaseline = 'middle'
    for (let t = 8; t <= 18; t += 2) {
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x(t), haut, 1, bas - haut)
      c.fillStyle = '#d3e9ea'; c.font = `500 ${large ? 15 : 13}px ${POLICE}`; c.fillText(`${t} h`, x(t), haut - 14)
    }
    c.fillStyle = '#fff'; c.font = `650 ${corps}px ${POLICE}`
    RANGS.forEach((n, i) => c.fillText(n, marge, milieu(i)))

    const barre = (de: number, a: number, y: number, fond: string, nom: string, vide = 0) => {
      const g = x(de) + 1, w = x(a) - x(de) - 2
      c.beginPath(); c.roundRect(g, y - epais / 2, w, epais, large ? 14 : 9)
      if (vide) { c.setLineDash([7, 6]); c.lineWidth = 2; c.strokeStyle = VIF; c.globalAlpha = vide; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; return }
      c.fillStyle = fond; c.fill()
      c.save(); c.clip(); c.fillStyle = '#06393d'; c.font = `650 ${corps}px ${POLICE}`
      // Sur téléphone, un nom de deux mots passe sur deux lignes.
      const lignes = large ? [nom] : nom.split(/ (?=\S+$)/)
      lignes.forEach((t, i) => c.fillText(t, g + (large ? 16 : 7), y + (i - (lignes.length - 1) / 2) * corps * 1.15, w - 9))
      c.restore()
    }
    for (const b of BARRES) barre(b.de, b.a, milieu(b.rang), b.fond, b.nom)
    if (k > 0) barre(RELAIS.de, RELAIS.a, milieu(RELAIS.depuis), '', '', etape(k, 0, .3))
    const y = milieu(RELAIS.depuis) + (milieu(RELAIS.vers) - milieu(RELAIS.depuis)) * k
    if (k > 0 && k < 1) { c.shadowColor = 'rgba(0,25,28,.45)'; c.shadowBlur = 26 * Math.sin(k * Math.PI); c.shadowOffsetY = 8 }
    barre(RELAIS.de, RELAIS.a, y, k > .85 ? '#fff' : VIF, RELAIS.nom)
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0
    c.fillStyle = JAUNE; c.fillRect(x(12.5) - 1, haut - 2, 2.5, bas - haut + 4)
    c.beginPath(); c.arc(x(12.5), haut - 2, 6, 0, 7); c.fill()
  }

  private trait(x: number, y: number, vx: number, vy: number, r: number) {
    const m = this.masque.getContext('2d')!
    m.globalCompositeOperation = 'destination-out'
    m.lineCap = 'round'
    // Trois passages de plus en plus fins : un bord doux.
    for (const [f, a] of [[1, .3], [.8, .5], [.58, 1]] as const) {
      m.lineWidth = r * 2 * f / 3; m.strokeStyle = `rgba(0,0,0,${a})`
      m.beginPath(); m.moveTo(x / 3, y / 3); m.lineTo(vx / 3 + .01, vy / 3); m.stroke()
    }
  }

  essuyer(x: number, y: number, r: number) {
    const d = this.dernier ?? { x, y }
    this.dernier = { x, y }
    this.trait(d.x, d.y, x, y, r)
    this.chemin += Math.hypot(x - d.x, y - d.y)
    if (this.chemin > 170 && !this.calme && this.gouttes.length < 24) {
      this.chemin = 0
      this.gouttes.push({ x: x + (Math.random() - .5) * r, y: y + r * .8, r: 2.4 + Math.random() * 2.6, v: 0, pause: .2 + Math.random() * .8 })
    }
  }
  lever() { this.dernier = null }

  /** Une image. « lame » : hauteur nettoyée en pixels. « relais » : avancée du remplacement. */
  image(dt: number, lame: number, relais: number) {
    const { ctx, ech, l, h } = this, m = this.masque.getContext('2d')!
    dt = Math.min(dt, .05)
    this.temps += dt
    ctx.setTransform(ech, 0, 0, ech, 0, 0)
    this.scene(ctx, relais)
    if (lame >= h) return

    // La buée revient lentement, plus vite derrière le titre.
    m.globalCompositeOperation = 'source-over'
    if (this.temps > .12) { this.temps = 0; m.fillStyle = 'rgba(255,255,255,.012)'; m.fillRect(0, 0, m.canvas.width, m.canvas.height) }
    if (this.abri && lame <= 0) {
      const a = this.abri
      m.save(); m.shadowColor = '#fff'; m.shadowBlur = 14; m.fillStyle = '#fff'
      m.fillRect(a.x / 3, a.y / 3, a.width / 3, a.height / 3); m.restore()
    }
    this.gouttes = this.gouttes.filter(g => {
      if (g.y < lame) return false
      if ((g.pause -= dt) > 0) return true
      g.v = Math.min(60 + g.r * 26, g.v + 420 * dt)
      if (Math.random() < dt) { g.pause = Math.random() * .4; g.v = 0 }
      const y = g.y
      g.y += g.v * dt; g.r *= 1 - dt * .12
      this.trait(g.x, y, g.x, g.y, g.r * 1.5)
      return g.y < h && g.r > 1.3
    })

    const c = this.calque.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'copy'; c.drawImage(this.buee, 0, 0)
    c.globalCompositeOperation = 'destination-in'; c.drawImage(this.masque, 0, 0, this.calque.width, this.calque.height)
    ctx.save()
    if (lame > 0) { ctx.beginPath(); ctx.rect(0, lame, l, h - lame); ctx.clip() }
    ctx.drawImage(this.calque, 0, 0, l, h)
    ctx.restore()
    for (const g of this.gouttes) {
      ctx.beginPath(); ctx.ellipse(g.x, g.y, g.r, g.r * 1.35, 0, 0, 7); ctx.fillStyle = 'rgba(6,57,61,.5)'; ctx.fill()
      ctx.beginPath(); ctx.arc(g.x - g.r * .3, g.y - g.r * .5, g.r * .38, 0, 7); ctx.fillStyle = '#fff'; ctx.fill()
    }
  }
}
