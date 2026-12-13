'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import YouTubePlaylistPlayer from '@/components/offrecords/YouTubePlaylistPlayer'

export default function WritingMusic({ soundtrackId, onClose }) {
  const [lists, setLists] = useState(null)
  const [selected, setSelected] = useState('')
  const [tracks, setTracks] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    supabase.from('off_playlists').select('id,title,is_public')
      .order('title').limit(300).then(({ data, error }) => {
        if (cancelled) return
        if (error) { setError('Impossible de charger les playlists.'); return }
        setLists(data)
        setSelected(String(data.find(p => p.id === soundtrackId)?.id ?? data[0]?.id ?? ''))
      })
    return () => { cancelled = true }
  }, [soundtrackId])

  useEffect(() => {
    if (!selected) return
    let cancelled = false
    supabase.from('off_tracks').select('id,video_id,title,created_at')
      .eq('playlist_id', selected).order('created_at').then(({ data, error }) => {
        if (cancelled) return
        if (error) setError('Impossible de charger les morceaux.')
        else setTracks(data)
      })
    return () => { cancelled = true }
  }, [selected])

  return (
    <aside id="writing-music" className="absolute right-2 top-2 z-30 max-h-[96%] w-[min(24rem,96%)] overflow-y-auto rounded-2xl bg-[#302537] p-4 text-white shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <label htmlFor="writing-playlist" className="font-serif text-xl text-amber-100">Off Records</label>
        <button type="button" className="text-sm underline" onClick={onClose}>Replier</button>
      </div>
      {lists?.length > 0 && <select id="writing-playlist" className="mb-3 w-full rounded-lg bg-[#1f1927] p-2" value={selected}
        onChange={event => { setTracks(null); setError(''); setSelected(event.target.value) }}>
        {lists.map(p => <option key={p.id} value={p.id}>{p.title}{p.id === soundtrackId ? ' · Bande-son du RP' : ''}{!p.is_public ? ' · Privée' : ''}</option>)}
      </select>}
      {error ? <p role="alert">{error}</p> : lists?.length === 0 ? <p>Aucune playlist disponible.</p> :
        tracks ? <YouTubePlaylistPlayer key={selected} playlistId={selected} tracks={tracks} /> : <p>Chargement…</p>}
    </aside>
  )
}
