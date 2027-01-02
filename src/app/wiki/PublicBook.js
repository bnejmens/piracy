import Link from 'next/link'
import { pathFor } from './catalog'
import { displayExternalImage } from '@/lib/displayExternalImage'
import { guides } from './guides'
import styles from './book.module.css'

export function Book({ children }) {
  return <main className={styles.book}>
    <header><nav aria-label="Navigation publique">
      <Link href="/" className={styles.brand}>⭒ Always ⭒</Link>
      <a className={styles.tour} href="/dashboard">Visiter le forum</a>
      <a href="/wiki">Wiki &amp; Lore</a>
      {Object.entries(guides).map(([key,g]) => <a key={key} href={'/'+key}>{g.label}</a>)}
      <Link href="/">Connexion</Link>
    </nav></header>
    <div className={styles.sheet}>{children}</div>
  </main>
}
export function Shelf({ cards }) {
  return <div className={styles.shelf}>{cards.map(c => {
    const img = displayExternalImage(c.image_url)
    return <a key={c.id} href={pathFor(c)}>
      {img ? <img alt="" loading="lazy" src={img} width="60" height="78" /> : <span aria-hidden="true">✧</span>}
      <div><small>{c.subcategory || c.category}</small>{c.title}</div>
    </a>
  })}</div>
}
