import { catalog, meta } from './catalog'
import { guides } from './guides'
import { Book, Shelf } from './PublicBook'
import styles from './book.module.css'
export function guideMeta(key) {
  return meta('/'+key,guides[key].title,guides[key].intro)
}
export default async function Guide({name}) {
  const guide = guides[name]
  const cards = await catalog()
  const links = guide.related.map(title=>cards.find(c=>c.title===title)).filter(Boolean)
  return <Book><article>
    <small>Always · Forum RP Harry Potter</small>
    <h1>{guide.title}</h1>
    <p className={styles.lead}>{guide.intro}</p>
    {guide.chapters.map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}
    <a className={styles.action} href={name==='rejoindre'?'/#inscription':'/rejoindre'}>{name==='rejoindre'?'Créer mon compte':'Rejoindre Always'} →</a>
  </article>
  {!!links.length && <><h2>À lire dans le wiki</h2><Shelf cards={links} /></>}
  </Book>
}
