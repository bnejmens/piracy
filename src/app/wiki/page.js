import { catalog, meta, ready } from './catalog'
import WikiSwitch from './WikiSwitch'
import { Book, Shelf } from './PublicBook'
import styles from './book.module.css'

export const dynamic = 'force-dynamic'
export const metadata = meta('/wiki','Wiki Harry Potter et lore du forum','Explore les personnages, les lieux, les créatures et les règles du forum RP Always, de Poudlard à Londres en 2026.')
export default async function Wiki() {
  // Même sélection que le sitemap. Le wiki membre conserve son propre catalogue.
  const cards = (await catalog()).filter(ready)
  const categories = [...new Set(cards.map(c => c.category || 'Autres'))].sort((a,b)=>a.localeCompare(b,'fr'))
  return <WikiSwitch><Book>
    <small>Encyclopédie du forum · {cards.length} fiches</small>
    <h1>Wiki &amp; Lore</h1>
    <p>Pour découvrir le monde sorcier de 2026, commence par <a href="/univers">le contexte</a> ou suis <a href="/rejoindre">le guide des premiers pas</a>.</p>
    <nav aria-label="Catégories" className={styles.tabs}>{categories.map((name,i)=><a key={name} href={'#categorie-'+i}>{name}</a>)}</nav>
    {categories.map((name,i)=><section key={name} id={'categorie-'+i}>
      <h2>{name}</h2><Shelf cards={cards.filter(c=>(c.category || 'Autres') === name)} />
    </section>)}
  </Book></WikiSwitch>
}
