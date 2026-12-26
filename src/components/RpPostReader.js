'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { currentPassage, keep, recall, readerOptions } from '@/lib/comfort.mjs'
import { useAudio } from './audio/AudioProvider'
import { supabase } from '@/lib/supabaseClient'
import styles from './RpPostReader.module.css'

// The same dialog hosts the non-modal scene player and the modal reader.
// The iframe keeps its DOM parent throughout both transitions.
export function ReaderSurface({ reading, theme, palette, dockClass, onClose, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!reading && dialog.matches(':modal')) {
      dialog.close()
      dialog.show()
    }
  }, [reading])
  return (
    <dialog ref={ref} open={!reading} data-theme={theme}
      aria-labelledby={reading ? 'rp-reader-title' : undefined}
      aria-label={reading ? undefined : 'Bande-son'}
      onClose={event => { if (reading && !event.currentTarget.open) onClose() }}
      className={reading ? [styles.reader, palette].join(' ') : dockClass}>
      {children}
    </dialog>
  )
}

function PlaylistChoices({ soundtrack, playingId, onPick }) {
  const [lists, setLists] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let cancelled = false
    supabase.from('off_playlists').select('id,title,is_public').order('title').limit(300)
      .then(({ data, error }) => {
        if (cancelled) return
        setError(Boolean(error))
        setLists(data || [])
      })
    return () => { cancelled = true }
  }, [])
  const choice = list => (
    <button key={list.id} type="button" aria-current={list.id === playingId}
      onClick={() => onPick(list)}>
      {list.id === playingId && '♫ '}{list.title}
      {list.id === soundtrack?.id ? ' · Bande-son du RP' : list.is_public === false ? ' · Privée' : ''}
    </button>
  )
  return <>
    {soundtrack && choice(soundtrack)}
    {lists === null ? <p>Chargement…</p> : error ? <p role="alert">Playlists indisponibles.</p> :
      !lists.length && !soundtrack ? <p>Aucune playlist disponible.</p> :
      lists.filter(list => list.id !== soundtrack?.id).map(choice)}
  </>
}

export default function RpPostReader({ themeControls, soundtrack, playingId, onPlaylist, hasPlayer, title, initialPosts, startPostId, hasPrevious, hasNext, loadPosts, renderByline, accountId, markerKey, initialFraction = 0 }) {
  const prefKey = 'always:reader-options:'+accountId
  const [prefs,setPrefs] = useState(()=>readerOptions(recall(prefKey)))
  const [settings,setSettings] = useState(false)
  const [audioMenu, setAudioMenu] = useState(null)
  const { setIsOpen } = useAudio()
  const audioRef = useRef(null)
  const audioButton = useRef(null)
  const textSize = prefs.size
  useEffect(() => {
    if (!audioMenu) return
    const dismiss = event => {
      if (!audioRef.current?.contains(event.target)) setAudioMenu(null)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [audioMenu])
  const layoutAnchor = useRef(null)
  const remember = useCallback(() => {
    const root = scrollRef.current
    if (!root || !root.clientHeight) return
    const passage = currentPassage(root)
    if (passage) keep(markerKey,passage)
  },[markerKey])
  const change = patch => {
    layoutAnchor.current = currentPassage(scrollRef.current)
    const next = readerOptions({...prefs,...patch})
    setPrefs(next)
    keep(prefKey,next)
  }
  const onTextSizeChange = size => change({size})
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const scrollRef = useRef(null)
  const startRef = useRef(null)
  const previousRef = useRef(null)
  const nextRef = useRef(null)
  const readingRef = useRef(null)
  const prependAnchor = useRef(null)
  const [posts, setPosts] = useState(initialPosts)
  const [more, setMore] = useState({ previous: hasPrevious, next: hasNext })
  const [loading, setLoading] = useState(null)
  const [failed, setFailed] = useState({})

  // Keep the author's hue while limiting brightness on the ivory page.
  useLayoutEffect(() => {
    for (const span of scrollRef.current.querySelectorAll('span[style]')) {
      if (span.style.color) span.style.setProperty('--dialogue', span.style.color)
    }
  }, [posts])

  const loadMore = useCallback(async direction => {
    if (readingRef.current || !more[direction]) return
    const previous = direction === 'previous'
    const boundary = previous ? posts[0] : posts.at(-1)
    readingRef.current = direction
    setLoading(direction)
    setFailed(current => ({ ...current, [direction]: false }))
    try {
      const batch = await loadPosts(direction, boundary)
      const existing = new Set(posts.map(post => post.id))
      const additions = batch.posts.filter(post => !existing.has(post.id))
      if (previous && additions.length) {
        const first = scrollRef.current?.querySelector('article')
        if (first) prependAnchor.current = { node: first, top: first.getBoundingClientRect().top }
      }
      if (additions.length) setPosts(current => previous ? [...additions, ...current] : [...current, ...additions])
      setMore(current => ({ ...current, [direction]: batch.hasMore && additions.length > 0 }))
    } catch {
      setFailed(current => ({ ...current, [direction]: true }))
    } finally {
      readingRef.current = null
      setLoading(null)
    }
  }, [loadPosts, more, posts])

  useLayoutEffect(() => {
    const anchor = prependAnchor.current
    if (!anchor) return
    scrollRef.current.scrollTop += anchor.node.getBoundingClientRect().top - anchor.top
    prependAnchor.current = null
  }, [posts])

  useEffect(() => {
    if (loading || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) loadMore(entry.target === previousRef.current ? 'previous' : 'next')
      }
    }, { root: scrollRef.current, rootMargin: '400px 0px' })
    if (more.previous && !failed.previous && previousRef.current) observer.observe(previousRef.current)
    if (more.next && !failed.next && nextRef.current) observer.observe(nextRef.current)
    return () => observer.disconnect()
  }, [failed, loadMore, loading, more])

  function pageControl(direction, ref) {
    if (!more[direction]) return null
    const previous = direction === 'previous'
    return (
      <div ref={ref} className={styles.pageControl}>
        <button type="button" disabled={!!loading} onClick={() => loadMore(direction)}>
          {loading === direction ? 'Chargement…' : failed[direction] ? 'Réessayer' :
            previous ? 'Charger les réponses précédentes' : 'Charger les réponses suivantes'}
        </button>
        {failed[direction] && <p role="alert">Impossible de charger ces réponses.</p>}
      </div>
    )
  }

  useLayoutEffect(() => {
    const dialog = scrollRef.current.closest('dialog')
    dialogRef.current = dialog
    if (!dialog.open) dialog.showModal()
    closeRef.current?.focus({ preventScroll: true })
    const start = startRef.current
    const scroll = scrollRef.current
    if (start) scroll.scrollTop = start.offsetTop + (initialFraction ? start.offsetHeight*initialFraction - 20 : -parseFloat(getComputedStyle(scroll).paddingTop))
  }, [startPostId,initialFraction])

  useLayoutEffect(()=>{
    const anchor = layoutAnchor.current
    layoutAnchor.current = null
    if (!anchor) return
    const root = scrollRef.current
    const item = [...root.querySelectorAll('article[data-passage]')].find(el=>el.dataset.passage===anchor.id)
    if (item) root.scrollTop = item.offsetTop + item.offsetHeight*anchor.fraction - 20
  },[prefs,settings,hasPlayer])

  useEffect(()=>{
    const root = scrollRef.current
    let timer
    function schedule(){
      clearTimeout(timer)
      timer=setTimeout(remember,180)
    }
    root.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('pagehide',remember)
    return ()=>{
      clearTimeout(timer)
      root.removeEventListener('scroll',schedule)
      window.removeEventListener('pagehide',remember)
    }
  },[remember])

  useEffect(() => {
    const dialog = dialogRef.current
    function cancel(event) {
      if (audioMenu) {
        event.preventDefault()
        setAudioMenu(null)
        audioButton.current?.focus()
      } else if (settings) {
        event.preventDefault()
        setSettings(false)
      } else remember()
    }
    dialog.addEventListener('cancel', cancel)
    return () => dialog.removeEventListener('cancel', cancel)
  }, [audioMenu, settings, remember])

  return (
    <div className={styles.pages}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarInner}>
          <h2 id="rp-reader-title" className={styles.title}>{title || 'Lecture du RP'}</h2>
          <div className={styles.controls}>
            {themeControls}
            <button type="button" aria-label="Réduire la taille du texte" title="Réduire le texte"
              disabled={textSize <= 17} onClick={() => onTextSizeChange(textSize - 2)}>A−</button>
            <button type="button" aria-label="Agrandir le texte" title="Agrandir le texte"
              disabled={textSize >= 27} onClick={() => onTextSizeChange(textSize + 2)}>A+</button>
            <button type="button" aria-label="Réglages de lecture" title="Police, interligne, largeur et alignement" aria-expanded={settings} onClick={()=>{layoutAnchor.current=currentPassage(scrollRef.current);setSettings(!settings)}}>Aa</button>
            <div className={styles.ambience} ref={audioRef}>
              <button id="reader-audio-toggle" type="button" ref={audioButton} title="Ambiance sonore et playlists"
                aria-label="Ambiance sonore et playlists" aria-expanded={Boolean(audioMenu)}
                onClick={() => setAudioMenu(audioMenu ? null : 'choose')}>♫</button>
              {audioMenu && <div className={styles.soundMenu}>
                {audioMenu === 'choose' ? <>
                  <button type="button" onClick={() => { setAudioMenu(null); audioButton.current.focus(); setIsOpen(true) }}>Ambiance sonore</button>
                  <button type="button" onClick={() => { audioButton.current.focus(); setAudioMenu('lists') }}>Playlists</button>
                </> : <>
                  <button type="button" onClick={() => setAudioMenu('choose')}>← Playlists</button>
                  <PlaylistChoices soundtrack={soundtrack} playingId={playingId} onPick={list => {
                    if (!hasPlayer) layoutAnchor.current = currentPassage(scrollRef.current)
                    onPlaylist(list)
                    setAudioMenu(null)
                    audioButton.current.focus()
                  }} />
                </>}
              </div>}
            </div>
            <button ref={closeRef} type="button" onClick={() => {remember();dialogRef.current.close()}}>Fermer</button>
          </div>
        </div>
      </div>
      {settings && <div className={styles.settings}>
        <label>Police <select value={prefs.font} onChange={e=>change({font:e.target.value})}>
          <option value="serif">Georgia</option><option value="sans">Sans empattement</option>
        </select></label>
        <label>Alignement <select value={prefs.align} onChange={e=>change({align:e.target.value})}>
          <option value="justify">Justifié</option><option value="left">À gauche</option>
        </select></label>
        <label>Interligne <select value={prefs.spacing} onChange={e=>change({spacing:Number(e.target.value)})}>
          <option value="1.55">Serré</option><option value="1.65">Normal</option><option value="1.85">Confort</option><option value="2.15">Aéré</option>
        </select></label>
        <label>Largeur <select value={prefs.width} onChange={e=>change({width:Number(e.target.value)})}>
          <option value="43">Étroite</option><option value="48">Normale</option><option value="55">Étendue</option><option value="68">Large</option>
        </select></label>
        <button type="button" onClick={()=>change(readerOptions())}>Réinitialiser</button>
      </div>}
      <div ref={scrollRef} tabIndex={0} aria-label="Réponses de la scène"  className={styles.scroll} style={{ '--page-width': prefs.width+'rem', '--line-spacing':prefs.spacing, '--reader-text-size': `${textSize}px` }}>
        {pageControl('previous', previousRef)}
        {posts.map(post => (
          <article data-passage={post.id} key={post.id} ref={post.id === startPostId ? startRef : undefined} className={styles.page}>
            <div className={styles.byline}>{renderByline(post)}</div>
            <div className={styles.content} lang="fr" data-font={prefs.font} style={{textAlign:prefs.align}} dangerouslySetInnerHTML={{ __html: post.html }} />
          </article>
        ))}
        {pageControl('next', nextRef)}
      </div>
    </div>
  )
}
