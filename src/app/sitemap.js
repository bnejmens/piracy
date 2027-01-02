import { origin, catalog, pathFor, ready } from './wiki/catalog'
import {directory,roster} from './publicForum'
import { guides } from './wiki/guides'
export const dynamic = 'force-dynamic'
export default async function sitemap() {
  const [cards,d,people]=await Promise.all([catalog(),directory(),roster()])
  return ['/', '/dashboard','/rp','/offrecords','/members',
    ...d.locations.filter(l=>d.topics.some(t=>t.location_id===l.id)).map(l=>'/rp?location='+l.id),
    ...d.topics.map(t=>'/rp/scene?topic='+t.id),
    ...people.map(c=>'/members?character='+c.id), '/wiki', ...Object.keys(guides).map(key=>'/'+key), ...cards.filter(ready).map(pathFor)]
    .map(path=>({url:origin+path}))
}
