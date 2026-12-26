'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

export const statusLabels = {pending:'En attente', published:'Publiée', rejected:'Refusée'}
export const reviewEvent = 'always:wiki-review'

export default function CardReview({card, onChange}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function review(status) {
    if (busy) return
    if (status === 'rejected' && !window.confirm('Refuser la carte « ' + card.title + ' » et la retirer du wiki public ?')) return
    setBusy(true)
    setMessage('')
    try {
      const {data,error} = await supabase.from('cards').update({status})
        .eq('id',card.id).eq('status',card.status).select('id,status').maybeSingle()
      if (error) throw error
      if (!data) {
        setMessage('Carte déjà traitée ou indisponible. Actualise la page.')
        return
      }
      onChange(data)
      window.dispatchEvent(new Event(reviewEvent))
    } catch {
      setMessage('Modification impossible. Vérifie tes droits et réessaie.')
    } finally { setBusy(false) }
  }
  return <>
    {card.status !== 'published' && <button type="button" disabled={busy} onClick={()=>review('published')}
      className="rounded-md bg-emerald-300 px-3 py-2 text-sm font-medium text-slate-950 disabled:opacity-50">Valider</button>}
    {card.status !== 'rejected' && <button type="button" disabled={busy} onClick={()=>review('rejected')}
      className="rounded-md border border-rose-300/50 bg-rose-500/15 px-3 py-2 text-sm text-rose-100 disabled:opacity-50">Refuser</button>}
    {message && <span role="alert" className="text-sm text-rose-200">{message}</span>}
  </>
}
