import { origin, catalog, pathFor, ready } from './wiki/catalog'
import { guides } from './wiki/guides'
export const dynamic = 'force-dynamic'
export default async function sitemap() {
  const cards = await catalog()
  return ['/', '/visite', '/wiki', ...Object.keys(guides).map(key=>'/'+key), ...cards.filter(ready).map(pathFor)]
    .map(path=>({url:origin+path}))
}
