import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'

export const origin = 'https://always-rp.vercel.app'
export const catalog = cache(async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const cards = []
  for (;;) {
    const { data, error } = await db.rpc('always_wiki_public').order('title').order('id').range(cards.length, cards.length + 499)
    if (error) throw new Error('Wiki indisponible : ' + error.code)
    cards.push(...data)
    if (data.length < 500) return cards
  }
})
export function slug(card) {
  const title = card.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').slice(0,80).replace(/^-+|-+$/g,'')
  return (title || 'fiche') + '-' + card.id
}
export const pathFor = card => '/wiki/fiche/' + slug(card)
export const ready = card => Boolean(card.description?.trim() && card.description.trim() !== '-' &&
  !/^(Carte créée par|Entrée de catégorie)/i.test(card.description.trim()) && !/^en cours\b/i.test(card.title))
export function meta(path, title, description, index = true) {
  const url = origin + path
  return { title: title + ' | Always RP', description, alternates: { canonical: url },
    robots: { index, follow: true }, openGraph: { title, description, url, siteName: 'Always', locale: 'fr_FR' } }
}
