'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import YouTubePlaylistPlayer from '@/components/offrecords/YouTubePlaylistPlayer'

export const musicPanel = 'absolute right-2 top-2 z-30 max-h-[96%] w-[min(24rem,96%)] overflow-y-auto rounded-2xl bg-[#302537] p-4 text-white shadow-2xl'

export function PlaylistPicker({ id, soundtrackId, selected, onSelect, onClose }) {
  const [lists, setLists] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    supabase.from('off_playlists').select('id,title,is_public')
      .order('title').limit(300).then(({ data, error }) => {
        if (cancelled) return
        if (error) setError('Impossible de charger les playlists.')
        else setLists(data || [])
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!selected && lists?.length) onSelect(lists.find(p => p.id === soundtrackId) || lists[0])
  }, [lists, selected, soundtrackId, onSelect])

  return <>
      <div className="mb-3 flex items-center justify-between">
        <label htmlFor={id} className="font-serif text-xl text-amber-100">Off Records</label>
        <button type="button" className="text-sm underline" onClick={onClose}>Replier</button>
      </div>
      {lists?.length > 0 && <select id={id} className="mb-3 w-full rounded-lg bg-[#1f1927] p-2" value={selected ?? ''}
        onChange={event => onSelect(lists.find(p => String(p.id) === event.target.value))}>
        {lists.map(p => <option key={p.id} value={p.id}>{p.title}{p.id === soundtrackId ? ' · Bande-son du RP' : ''}{!p.is_public ? ' · Privée' : ''}</option>)}
      </select>}
    {error ? <p role="alert">{error}</p> : lists?.length === 0 ? <p>Aucune playlist disponible.</p> :
      !lists && !selected ? <p>Chargement…</p> : null}
  </>
}

export default function WritingMusic({ soundtrackId, onClose }) {
  const [selected, setSelected] = useState('')
  const [tracks, setTracks] = useState(null)
  const [error, setError] = useState('')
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
    <aside id="writing-music" className={musicPanel}>
      <PlaylistPicker id="writing-playlist" soundtrackId={soundtrackId} selected={selected}
        onClose={onClose} onSelect={list => { setTracks(null); setError(''); setSelected(list.id) }} />
      {error ? <p role="alert">{error}</p> :
        tracks ? <YouTubePlaylistPlayer key={selected} playlistId={selected} tracks={tracks} /> : selected ? <p>Chargement…</p> : null}
    </aside>
  )
}
