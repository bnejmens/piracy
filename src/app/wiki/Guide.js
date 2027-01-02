import { Zones } from '../visite/zones'
import { catalog, meta, ready } from './catalog'
import { guides } from './guides'
import { Book, Shelf } from './PublicBook'
import styles from './book.module.css'
export function guideMeta(key) {
  return meta('/'+key,guides[key].title,guides[key].intro)
}
export default async function Guide({name}) {
  const guide = guides[name]
  const cards = (await catalog()).filter(ready)
  const scenarios = cards.filter(c=>/sc[eé]nari/i.test(c.subcategory||''))
  const art = {univers:'rp/zone-london.png',personnages:'rp/zone-godrics-hollow.png',reglement:'rp/zone-ministry.png',fonctionnement:'rp/zone-hogwarts.png',rejoindre:'dashboard-window.webp'}[name]
  const links = guide.related.map(title=>cards.find(c=>c.title===title)).filter(Boolean)
  return <Book>
    <div className={styles.hero} style={{backgroundImage:'linear-gradient(90deg,#170e21ed, #160e1fb0 47%, #10091814),linear-gradient(0deg,#180e23b0,transparent 70%),url(/images/'+art+')'}}>
    <small>Always  ✦  {guide.label}</small>
    <h1>{guide.title}</h1>
    <p className={styles.lead}>{guide.intro}</p>
    <a className={styles.action} href="/visite">Entrer en visite libre →</a>
    </div>
    {name==='univers' && <><h2>Explore les scènes RP</h2><Zones /></>}
    {name==='personnages' && !!scenarios.length && <section id="scenarios"><h2>Scénarios et préliens</h2><Shelf cards={scenarios}/></section>}
    {name==='fonctionnement' && <><h2>Essaie la liseuse et l’éditeur</h2><Zones /></>}
    <article className={styles.chapters}>
    {guide.chapters.map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}
    <a className={styles.action} href={name==='rejoindre'?'/#inscription':'/rejoindre'}>{name==='rejoindre'?'Créer mon compte':'Rejoindre Always'} →</a>
  </article>
  {!!links.length && <><h2>À lire dans le wiki</h2><Shelf cards={links} /></>}
  </Book>
}
