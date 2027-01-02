import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'

import { postPath } from '@/lib/postLinks.mjs'

function PostLink({ number }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy(event) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const url = event.currentTarget.href
    try {
      await navigator.clipboard.writeText(url)
      clearTimeout(timer.current)
      setCopied(true)
      timer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copie le lien de cette réponse', url)
    }
  }
  return <a href={postPath(number)} onClick={copy} title="Copier le lien de cette réponse"
    aria-label={'Copier le lien de la réponse n° ' + number}
    className="relative ml-auto inline-flex min-h-9 min-w-11 shrink-0 items-center justify-center rounded-lg border border-current/25 px-2 text-sm font-medium tabular-nums hover:bg-current/10 focus-visible:outline">
    #{number}
    <span role="status" className={copied ? 'absolute right-0 top-full z-20 mt-1 whitespace-nowrap rounded-md bg-[#392b42] px-3 py-1 text-xs text-amber-100 shadow-lg' : 'sr-only'}>
      {copied ? 'Lien copié ✓' : ''}
    </span>
  </a>
}

export default function PostHeader({ number, knownAuthor, authorCharacterId, createdAt, onAvatarClick }) {
  const [fallback, setDisplay] = useState(null)
  const display = knownAuthor || fallback
  useEffect(() => {
    if (knownAuthor) return
    let ok = true
    const run = async () => {
      if (authorCharacterId) {
        const { data: ch } = await supabase
          .from('characters').select('name, avatar_url').eq('id', authorCharacterId).maybeSingle()
        if (ok && ch) { setDisplay({ name: ch.name, avatar_url: ch.avatar_url }); return }
      }
      if (ok) setDisplay(null)
    }
    run(); return () => { ok = false }
  }, [authorCharacterId,knownAuthor])

  const name = (authorCharacterId && display?.name) || 'Missing'
  const initial = (name[0] || '?').toUpperCase()

  return (
    <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
      <button
        type="button"
        onClick={onAvatarClick}
        disabled={!display || !authorCharacterId || !onAvatarClick}
        className="h-12 w-12 shrink-0 rounded-full overflow-hidden ring-2 ring-white/25 bg-white/10 shadow-[0_8px_24px_rgba(0,0,0,.25)] focus:outline-none hover:ring-amber-300/60 transition"
        title={display && authorCharacterId && onAvatarClick ? "Voir la fiche" : undefined}
      >
        {authorCharacterId && display?.avatar_url
          ? <img src={display.avatar_url} alt="" className="w-full h-full object-cover" />
          : <div className="grid place-items-center w-full h-full opacity-80 text-lg">{initial}</div>}
      </button>
      <div className="min-w-0 leading-tight">
        <div className="break-words font-semibold">{name}</div>
        <div className="text-xs opacity-70">{new Date(createdAt).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})}</div>
      </div>
      {number && <PostLink number={number} />}
    </div>
  )
}
