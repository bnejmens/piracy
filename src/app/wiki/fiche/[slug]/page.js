import { notFound, permanentRedirect } from 'next/navigation'
import { catalog, meta, pathFor, slug, ready } from '../../catalog'
import { Book, Shelf } from '../../PublicBook'
import { getCardPaths, pathLabel } from '../../categoryPaths'
import { displayExternalImage } from '@/lib/displayExternalImage'
import styles from '../../book.module.css'

export const dynamic = 'force-dynamic'
async function lookup(params) {
  const {slug: key} = await params
  const cards = await catalog()
  const card = cards.find(c => c.id === key.slice(-36))
  if (!card) notFound()
  if (slug(card) !== key) permanentRedirect(pathFor(card))
  return { card, cards }
}
export async function generateMetadata({params}) {
  const {card} = await lookup(params)
  return meta(pathFor(card),card.title + ' · Wiki',card.description?.replace(/\s+/g,' ').slice(0,160) || card.title,ready(card))
}
export default async function Entry({params}) {
  const {card, cards} = await lookup(params)
  const image = displayExternalImage(card.image_url)
  const related = cards.filter(c=>c.id!==card.id && c.category===card.category && ready(c))
    .sort((a,b)=>Number(b.subcategory===card.subcategory)-Number(a.subcategory===card.subcategory)).slice(0,3)
  return <Book>
    <a href="/wiki">← Toutes les fiches</a>
    <article>
      <h1>{card.title}</h1>
      {getCardPaths(card).map(p=><small key={pathLabel(p)}>{pathLabel(p)}</small>)}
      <div className={styles.prose}>
        {image && <a href={image}><img className={styles.portrait} src={image} alt={card.title} /></a>}
        {card.description?.trim() === '-' || !card.description ? 'Fiche en cours de rédaction.' : card.description.split(/(https:\/\/discord\.gg\/[a-zA-Z0-9_-]+)/g).map((part,i)=>i%2 ? <a key={i} href={part} rel="noreferrer">Rejoindre le Discord</a> : part)}
      </div>
    </article>
    {!!related.length && <><h2>Dans la même rubrique</h2><Shelf cards={related} /></>}
  </Book>
}
