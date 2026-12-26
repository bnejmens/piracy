'use client'

import radio from './soundtrack.module.css'
import { useEffect, useRef, useState } from 'react'

// Le lecteur YouTube reste visible : une vidéo intégrée ne doit pas être
// transformée en lecteur audio dissimulé ni démarrer sans action du joueur.
let youtubeAPIPromise = null

function getYouTubeAPI() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Navigateur requis'))
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (youtubeAPIPromise) return youtubeAPIPromise

  youtubeAPIPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT)
    }
    let script = document.querySelector('script[data-offrecords-youtube]')
    if (!script) {
      script = document.createElement('script')
      script.dataset.offrecordsYoutube = 'true'
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.body.appendChild(script)
    }
    script.addEventListener('error', () => {
      youtubeAPIPromise = null
      reject(new Error('YouTube est inaccessible. Vérifie ta connexion ou les extensions du navigateur.'))
    }, { once: true })
  })
  return youtubeAPIPromise
}

export function parseYouTubeId(input = '') {
  const str = String(input).trim()
  if (!str) return null
  const iframe = str.match(/<iframe[^>]+src=["']([^"']+)["']/i)
  try {
    const url = new URL(iframe ? iframe[1] : str)
    const host = url.hostname.toLowerCase()
    let id = null
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0]
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      const segments = url.pathname.split('/').filter(Boolean)
      id = url.searchParams.get('v') || ((['embed', 'shorts', 'live'].includes(segments[0])) ? segments[1] : null)
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

// Keep the queue in Always. Off Records stores individual video IDs, and
// the iframe does not need to expose a YouTube playlist to navigate them.
function createQueue(ids, load) {
  const sequential = ids.map((_, index) => index)
  let order = sequential
  let position = 0

  function go(next) {
    if (next < 0 || next >= order.length) return
    position = next
    const index = order[position]
    load(ids[index], index)
  }

  return {
    select(index) { go(order.indexOf(index)) },
    previous() { go(Math.max(0, position - 1)) },
    next() { go(position + 1) },
    shuffle(enabled) {
      const current = order[position]
      if (!enabled) {
        order = sequential
        position = current
        return
      }
      const remaining = sequential.filter(index => index !== current)
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[remaining[i], remaining[j]] = [remaining[j], remaining[i]]
      }
      order = [current, ...remaining]
      position = 0
    },
  }
}

export default function YouTubePlaylistPlayer({ playlistId, tracks, dock }) {
  const playable = tracks.filter(track => track.video_id)
  const key = playable.map(track => track.video_id).join('|')
  return <Playlist key={playlistId + ':' + key} tracks={playable} videoKey={key} dock={dock} />
}

function Playlist({ tracks, videoKey, dock }) {
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const queueRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [error, setError] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const toggleRef = useRef(null)
  const current = tracks[currentIndex]

  useEffect(() => {
    const host = hostRef.current
    if (!host || !videoKey) return
    const ids = videoKey.split('|')
    let mounted = true
    let created = null
    let playing = false

    getYouTubeAPI().then(YT => {
      if (!mounted) return
      // Only the child is replaced by the iframe. React owns the host.
      const target = document.createElement('div')
      host.replaceChildren(target)
      created = new YT.Player(target, {
        height: '100%',
        width: '100%',
        videoId: ids[0],
        playerVars: { autoplay: 0, controls: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: event => {
            if (!mounted) return
            const player = event.target
            playerRef.current = player
            queueRef.current = createQueue(ids, (videoId, index) => {
              playing = false
              setError('')
              setCurrentIndex(index)
              player.loadVideoById(videoId)
            })
            setReady(true)
          },
          onStateChange: event => {
            if (!mounted) return
            if (event.data !== YT.PlayerState.BUFFERING) setIsPlaying(event.data === YT.PlayerState.PLAYING)
            if (event.data === YT.PlayerState.PLAYING) {
              playing = true
              setError('')
            } else if (event.data === YT.PlayerState.ENDED && playing) {
              playing = false
              queueRef.current?.next()
            }
          },
          onAutoplayBlocked: () => {
            if (mounted) setError('Lecture bloquée par le navigateur. Appuie sur Écouter pour reprendre.')
          },
          onError: () => {
            playing = false
            if (mounted) setIsPlaying(false)
            if (mounted) setError('Cette vidéo ne peut pas être lue ici. Essaie le titre suivant.')
          },
        },
      })
    }).catch(err => { if (mounted) setError(err.message) })

    return () => {
      mounted = false
      playerRef.current = null
      queueRef.current = null
      try { created?.destroy?.() } catch { /* player déjà démonté */ }
      host.replaceChildren()
    }
  }, [videoKey])

  const toggleShuffle = () => {
    queueRef.current?.shuffle(!shuffle)
    setShuffle(!shuffle)
  }

  const trackList = (
    <div className="max-h-60 space-y-1 overflow-y-auto overscroll-contain">
            {tracks.map((t, i) => (
              <button
                type="button"
                aria-current={i === currentIndex ? "true" : undefined}
                key={t.id}
                onClick={() => queueRef.current?.select(i)}
                disabled={!ready}
                className={`flex w-full min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition disabled:opacity-60 ${i === currentIndex ? 'border-amber-300/35 bg-amber-200/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
              >
                <span className="shrink-0 text-amber-200">{i === currentIndex ? '♫' : '▶'}</span>
                <span className="min-w-0 flex-1 truncate">{t.title || `Piste ${i + 1}`}</span>
              </button>
            ))}
          </div>
  )

  if (dock) {
    const name = current?.title || `Piste ${currentIndex + 1}`
    const toggleList = () => {
      dock.toggle()
      toggleRef.current?.focus({ preventScroll: true })
    }
    return (
      <div className={radio.player} onKeyDown={event => {
        if (event.key === 'Escape' && dock.open) { event.preventDefault(); toggleList() }
      }}>
        <div ref={hostRef} className={radio.video} />
        <div className={radio.info}>
          <div className={radio.heading}>
            <span title={dock.title}>{dock.title}</span>
            <button type="button" onClick={dock.stop} title="Arrêter et retirer le lecteur" aria-label="Arrêter et retirer le lecteur">■</button>
          </div>
          <strong aria-live="polite" title={name}>{name}</strong>
          {error && <small role="alert">{error}</small>}
          <div className={radio.transport}>
            <button type="button" disabled={!ready} aria-label="Titre précédent" onClick={() => queueRef.current?.previous()}>
              <svg viewBox="0 0 24 24"><path d="M5 5h2v14H5zM19 5 8 12l11 7z" /></svg>
            </button>
            <button type="button" disabled={!ready} aria-label={isPlaying ? 'Pause' : 'Lecture'} className={radio.play}
              onClick={() => isPlaying ? playerRef.current?.pauseVideo() : playerRef.current?.playVideo()}>
              <svg viewBox="0 0 24 24"><path d={isPlaying ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4v16l14-8z'} /></svg>
            </button>
            <button type="button" disabled={!ready} aria-label="Titre suivant" onClick={() => queueRef.current?.next()}>
              <svg viewBox="0 0 24 24"><path d="M17 5h2v14h-2zM5 5l11 7-11 7z" /></svg>
            </button>
          </div>
          <div className={radio.actions}>
            <button type="button" disabled={!ready || tracks.length < 2} onClick={toggleShuffle} aria-pressed={shuffle} title="Lecture aléatoire" aria-label="Lecture aléatoire">
              <svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeWidth="2" d="M2 6h3c6 0 7 12 13 12h4m-4-4 4 4-4 4M2 18h3c6 0 7-12 13-12h4m-4-4 4 4-4 4" /></svg>
            </button>
            <button type="button" ref={toggleRef} onClick={toggleList} aria-expanded={dock.open} aria-label={dock.open ? 'Replier la playlist' : 'Ouvrir la playlist'}>
              <svg viewBox="0 0 24 24"><path d="M2 5h20v2H2zM2 11h20v2H2zM2 17h13v2H2z" /></svg>
              <span>{currentIndex + 1}/{tracks.length}</span>
            </button>
          </div>
        </div>
        {dock.open && (
          <section className={radio.queue} aria-label="Liste des morceaux">
            <div className={radio.heading}>
              <span>{dock.title}</span>
              <button type="button" onClick={toggleList} aria-label="Replier la liste sans interrompre la musique">Replier ⌄</button>
            </div>
            {trackList}
          </section>
        )}
      </div>
    )
  }

  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-amber-200/15 bg-black/30 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg text-amber-100">Écouter la playlist</h3>
        <span className="text-xs text-white/50">{tracks.length} morceau{tracks.length > 1 ? 'x' : ''}</span>
      </div>
      {!tracks.length ? (
        <p className="rounded-lg border border-white/10 bg-black/15 p-4 text-sm text-white/55">
          Aucun titre ajouté à cette playlist.
        </p>
      ) : (
        <>
          <div className="aspect-video min-w-0 overflow-hidden rounded-lg border border-amber-200/15 bg-black">
            <div ref={hostRef} className="h-full w-full" />
          </div>
          {error && <p role="alert" className="text-xs text-rose-200">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => queueRef.current?.previous()} disabled={!ready} aria-label="Titre précédent" className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm disabled:opacity-40">⏮</button>
            <button type="button" onClick={() => playerRef.current?.playVideo?.()} disabled={!ready} aria-label="Lecture" className="rounded-lg bg-amber-300 px-3 py-2 text-sm font-semibold text-[#251a2d] disabled:opacity-40">▶ Écouter</button>
            <button type="button" onClick={() => playerRef.current?.pauseVideo?.()} disabled={!ready} aria-label="Pause" className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm disabled:opacity-40">⏸</button>
            <button type="button" onClick={() => queueRef.current?.next()} disabled={!ready} aria-label="Titre suivant" className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm disabled:opacity-40">⏭</button>
            <button
              type="button"
              onClick={toggleShuffle}
              disabled={!ready || tracks.length < 2}
              aria-pressed={shuffle}
              className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-40 ${shuffle ? 'border-amber-300/50 bg-amber-200/20 text-amber-100' : 'border-white/20 bg-white/10'}`}
            >
              Aléatoire
            </button>
            <span className="min-w-0 flex-1 truncate text-xs text-white/65">{current?.title || `Piste ${currentIndex + 1}`}</span>
          </div>
          {trackList}
        </>
      )}
      <p className="text-[11px] leading-relaxed text-white/45">
        Après lancement, les morceaux s’enchaînent jusqu’à la fin de la playlist.
        Les vidéos dont l’intégration est désactivée ne pourront pas être lues ici.
      </p>
    </section>
  )
}
