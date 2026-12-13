import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'

export default function PostHeader({ knownAuthor, authorCharacterId, createdAt, onAvatarClick }) {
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
        <div className="text-xs opacity-70">{new Date(createdAt).toLocaleString()}</div>
      </div>
    </div>
  )
}
