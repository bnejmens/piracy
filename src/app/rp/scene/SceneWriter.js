'use client'

import { keep, recall } from '@/lib/comfort.mjs'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import styles from './writer.module.css'
import ImageDialog from './ImageDialog'
import { imageUrl } from './imageMarkup.mjs'
import EditorToolbar from './EditorToolbar'
import SoundTrigger from '@/components/audio/SoundTrigger'
import WritingMusic from './WritingMusic'
import { countWords, useRpDraft } from './useRpDraft'
import ColorPalette from '@/components/ColorPalette'
import { formatPost } from './postContent'

export default function SceneWriter({ demo = false, draftKey, theme, themeControls, activeTopic, dialogueColor, onSubmitPost, initialText = '', onCancelEdit }) {
  const editing = Boolean(onCancelEdit)
  const { draft, save: setRaw } = useRpDraft(draftKey, initialText)
  const raw = draft.value
  const words = useMemo(() => countWords(raw), [raw])
  const [expanded, setExpanded] = useState(false)
  const sizeKey = 'always:writer-size:'+draftKey.split(':')[3]
  const [size, updateSize] = useState(()=>{
    const saved=recall(sizeKey)
    return Number.isInteger(saved) && saved>=15 && saved<=29 ? saved : 19
  })
  const setSize = value => { updateSize(value); keep(sizeKey,value) }
  const lock=useRef(false)
  const [notice,setNotice]=useState('')
  const [quiet,setQuiet]=useState(false)
  useEffect(()=>{
    if (!draft.error || !raw) return
    const warn = event=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[draft.error,raw])
  function download() {
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}))
    link.download='Always-brouillon-'+new Date().toISOString().slice(0,10)+'.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  const [music, setMusic] = useState(false)
  const [musicLoaded, setMusicLoaded] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [preview, setPreview] = useState(null)
  const textareaRef = useRef(null)
  const writerRef = useRef(null)
  const previewRef = useRef(null)
  const [imageTarget, setImageTarget] = useState(null)
  useLayoutEffect(()=>{
    const vv=window.visualViewport
    const modal=writerRef.current
    if (!vv || !expanded || !modal) return
    const sync=()=>{
      modal.style.setProperty('--visible-height',vv.height+'px')
      modal.style.setProperty('--visible-top',vv.offsetTop+'px')
      modal.toggleAttribute('data-keyboard',vv.height<window.innerHeight-110 && vv.scale===1)
    }
    sync()
    vv.addEventListener('resize',sync)
    vv.addEventListener('scroll',sync)
    return ()=>{vv.removeEventListener('resize',sync);vv.removeEventListener('scroll',sync)}
  },[expanded])

  function openImage() {
    const { selectionStart: start, selectionEnd: end } = textareaRef.current
    const url = imageUrl(raw.slice(start, end))
    setImageTarget({ url, start: url ? start : end, end })
  }

  function insertImage(code) {
    const { start, end } = imageTarget
    setRaw(raw.slice(0, start) + code + raw.slice(end))
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(start + code.length, start + code.length)
    })
  }
  const position = useRef(null)

  function resize(open) {
    const field = textareaRef.current
    position.current = [field.selectionStart, field.selectionEnd, field.scrollTop]
    setExpanded(open)
    setMusic(false)
    setMusicLoaded(false)
    setShowPalette(false)
  }

  useLayoutEffect(() => {
    if (expanded) writerRef.current.showModal()
    if (!position.current) return
    const [start, end, scroll] = position.current
    const field = textareaRef.current
    field.focus({ preventScroll: true })
    field.setSelectionRange(start, end)
    field.scrollTop = scroll
  }, [expanded])

  function discardEdit() {
    if (publishing) return
    if (raw !== initialText && !window.confirm('Abandonner les modifications de cette réponse ?')) return
    setRaw('')
    onCancelEdit()
  }

  async function submit() {
    if (lock.current || publishing || !raw.trim()) return
    if (!demo && !navigator.onLine) {setNotice('Hors connexion. Ton texte reste dans l’éditeur.');return}
    if (!demo && draft.error && !window.confirm('Le brouillon local est en conflit ou indisponible. Envoyer le texte affiché ?')) return
    lock.current=true
    setNotice('')
    setPublishing(true)
    try {
      if (await onSubmitPost(raw)) {
        setRaw('')
        if (!editing && expanded && writerRef.current) resize(false)
      }
    } catch {
      setNotice('Envoi non confirmé. Vérifie la scène avant de réessayer.')
    } finally { lock.current=false; setPublishing(false) }
  }

  const insertAroundSelection = (before, after, payload='', selectPlaceholder=false) => {
    const ta = textareaRef.current
    if (!ta) { setRaw(raw + before + payload + after); return }
    const start = ta.selectionStart ?? raw.length
    const end   = ta.selectionEnd   ?? raw.length
    const pre   = raw.slice(0, start)
    const mid   = raw.slice(start, end) || payload
    const post  = raw.slice(end)
    const next  = `${pre}${before}${mid}${after}${post}`
    setRaw(next)
    const pos = (pre + before + mid).length
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(selectPlaceholder && start === end ? pos - mid.length : pos, pos) })
  }


  function insertList(tag) {
    const ta = textareaRef.current
    const selected = raw.slice(ta.selectionStart, ta.selectionEnd)
    const items = (selected || '…').split('\n').map(line => '[li]' + line + '[/li]').join('')
    const code = '[' + tag + ']' + items + '[/' + tag + ']'
    const start = ta.selectionStart
    setRaw(raw.slice(0, start) + code + raw.slice(ta.selectionEnd))
    requestAnimationFrame(() => {
      ta.focus()
      const pos = start + (selected ? code.length : code.indexOf('…'))
      ta.setSelectionRange(pos, pos + (selected ? 0 : 1))
    })
  }

  const editor = (
    <div className={expanded ? styles.sheet : 'min-h-0 overflow-y-auto p-3 sm:p-4'}>
      <div inert={publishing ? true : undefined} className={expanded ? styles.work : 'min-w-0 space-y-3'}>
        <div hidden={expanded && quiet} className={expanded ? styles.tools : 'relative z-20 rounded-lg border border-white/10 bg-white/10 backdrop-blur-md'}>
          <div className="p-2">
    <EditorToolbar
      dialogueColor={dialogueColor}
      onDialogue={() => insertAroundSelection(`[color=${dialogueColor}]"`, '"[/color]', 'xxx', true)}
      onNpcDialogue={() => insertAroundSelection('[b]"', '"[/b]', 'xxx', true)}
      onBold={() => insertAroundSelection('[b]','[/b]')}
      onItalic={() => insertAroundSelection('[i]','[/i]')}
      onUnderline={() => insertAroundSelection('[u]','[/u]')}
      onStrike={() => insertAroundSelection('[s]','[/s]')}
      onQuote={() => insertAroundSelection('[quote]','[/quote]')}
      onCode={() => insertAroundSelection('[code]','[/code]')}
      onUL={() => insertList('ul')}
      onOL={() => insertList('ol')}
      onCenter={() => insertAroundSelection('[center]','[/center]')}
      onLeft={() => insertAroundSelection('[left]','[/left]')}
      onRight={() => insertAroundSelection('[right]','[/right]')}
      onH2={() => insertAroundSelection('[h2]','[/h2]')}
      onHR={() => insertAroundSelection('[hr]','')}
      onSize={() => insertAroundSelection('[size=18]','[/size]')}
      onLink={() => insertAroundSelection('[url=https://]','[/url]','lien')}
      onImage={openImage}
      onPickColor={() => setShowPalette(v => !v)}
onYouTube={() => {
    const url = prompt('URL YouTube (watch / youtu.be / embed) ?')?.trim()
    if (!url) return
    const w = prompt('Largeur (px, optionnel)', '720')?.trim()
    const h = prompt('Hauteur (px, optionnel)', '405')?.trim()
    const al = (prompt('Alignement (left|center|right, optionnel)', 'center')||'').trim().toLowerCase()
    const opts = [
      w && /^\d+$/.test(w) ? `width=${w}` : null,
      h && /^\d+$/.test(h) ? `height=${h}` : null,
      /^(left|center|right)$/.test(al) ? `align=${al}` : null,
    ].filter(Boolean).join(' ')
    insertAroundSelection(`[youtube${opts ? ' ' + opts : ''}]`, `[/youtube]`, url)
  }}

onVimeo={() => {
  const url = prompt(
    'Adresse Vimeo (vimeo.com/12345 ou player.vimeo.com/video/12345) ?'
  )?.trim()

  if (!url) return

  const match = url.match(
    /vimeo\.com\/(?:video\/)?(\d+)/i
  )

  if (!match) {
    alert('Adresse Vimeo invalide.')
    return
  }

  insertAroundSelection(
    '[vimeo]',
    '[/vimeo]',
    `https://player.vimeo.com/video/${match[1]}`
  )
}}

    />
  </div>

  {showPalette && (
    <div className="px-2 pb-2">
      <ColorPalette
        columns={10}
        size={22}
        onPick={(hex) => {
          insertAroundSelection(`[color=${hex}]`, `[/color]`, 'texte')
          setShowPalette(false)
        }}
      />
    </div>
  )}
        </div>
        <textarea ref={textareaRef} rows={8} disabled={publishing} value={raw} lang="fr" aria-label="Texte du post"
          onKeyDown={e=>{
            if ((e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing && !e.altKey) {
              const tag={b:'b',i:'i',u:'u'}[e.key.toLowerCase()]
              if (tag) {e.preventDefault();insertAroundSelection('['+tag+']','[/'+tag+']')}
              if (e.key.toLowerCase()==='s') {e.preventDefault();if(raw.trim()) download()}
            }
          }}
          onChange={event => {setNotice('');setRaw(event.target.value)}} placeholder="Écris ton post en BBCode…"
          style={expanded ? { fontSize: size } : undefined}
          className={expanded ? styles.page : 'w-full lg:min-h-[120px] rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white placeholder-white/60 outline-none focus:ring-2 focus:ring-amber-300/60'} />
      </div>
      <footer className={expanded ? styles.footer : 'mt-3 flex flex-wrap items-center gap-2'}>
        <button type="button" disabled={!raw.trim() || publishing} onClick={download} className="px-2 py-1 text-xs underline underline-offset-4" title="Télécharger le brouillon en texte avec ses balises">Copie .txt</button>
        {notice && <span role="alert" className="text-xs">{notice}</span>}
        <span className="text-sm tabular-nums">{words} mot{words > 1 ? 's' : ''}</span>
        <span data-error={!!draft.error} className={draft.error ? 'text-xs font-medium text-red-500' : 'text-xs opacity-75'} role="status">{draft.error || draft.status}</span>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {editing && <button type="button" disabled={publishing} onClick={discardEdit}
            className="rounded-lg px-3 py-2 text-sm disabled:opacity-50">Annuler</button>}
          <button type="button" disabled={!raw.trim() || publishing}
            onClick={() => {
              setPreview(formatPost(raw))
              previewRef.current.showModal()
            }}
            className="rounded-lg border border-current/20 px-3 py-2 text-sm disabled:opacity-50">Prévisualiser</button>
          <button type="button" onClick={submit} disabled={!raw.trim() || publishing}
            className={expanded ? styles.publish : 'rounded-lg bg-amber-300 px-3 py-2 font-medium text-slate-900 hover:bg-amber-200 disabled:opacity-50'}>
            {demo ? 'Lire avec ma réponse' : editing ? (publishing ? 'Enregistrement…' : 'Enregistrer') : (publishing ? 'Publication…' : 'Publier')}
          </button>
        </div>
      </footer>
    </div>
  )
  return <>
    <header className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#32263f]/80 px-4 py-1.5 text-white/90">
      <h2 className="truncate text-sm font-medium">{editing ? 'Modifier la réponse' : 'Rédiger une réponse'}</h2>
      <button type="button" disabled={publishing} aria-haspopup="dialog" onClick={() => resize(true)}
        className="flex shrink-0 items-center gap-2 rounded-lg border border-amber-100/20 px-3 py-1 text-sm text-amber-100 hover:bg-white/10">
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M3 8V3h5m4 0h5v5M3 12v5h5m4 0h5v-5" />
        </svg>Agrandir
      </button>
    </header>
    {expanded ? (
      <dialog ref={writerRef} className={styles.writer} data-theme={theme} aria-labelledby="writer-title"
        onCancel={event => { event.preventDefault(); if (music) setMusic(false); else resize(false) }}>
        <div className={styles.bar}>
          <h2 id="writer-title">{editing && 'Modification · '}{activeTopic.title}</h2>
          <div className={styles.controls}>
            {themeControls}
            <button type="button" aria-pressed={quiet} onClick={()=>setQuiet(!quiet)} title="Afficher ou masquer la mise en forme">{quiet?'Outils':'Masquer les outils'}</button>
            <button type="button" aria-label="Réduire le texte" disabled={size <= 15} onClick={() => setSize(size - 2)}>A−</button>
            <button type="button" aria-label="Agrandir le texte" disabled={size >= 29} onClick={() => setSize(size + 2)}>A+</button>
            {!demo && <button type="button" aria-expanded={music} onClick={() => { setMusicLoaded(true); setMusic(!music) }}>♫ Playlists</button>}
            <SoundTrigger />
            <button type="button" onClick={() => resize(false)}>Réduire</button>
          </div>
        </div>
        <div className={styles.body}>
          {editor}
          {musicLoaded && <div hidden={!music}>
            <WritingMusic soundtrackId={activeTopic.soundtrack_playlist_id} onClose={() => setMusic(false)} />
          </div>}
        </div>
      </dialog>
    ) : editor}
    {imageTarget && <ImageDialog initialUrl={imageTarget.url} theme={expanded ? theme : 'dark'}
      onInsert={insertImage} onClose={() => setImageTarget(null)} />}
    <dialog ref={previewRef} onClose={() => setPreview(null)} aria-label="Prévisualisation"
      className="m-auto max-h-[90dvh] w-[94vw] max-w-3xl overflow-auto rounded-2xl border border-amber-200/20 bg-[#1c1427] text-[#f4e7d2] shadow-2xl backdrop:bg-black/70">
      <div className="sticky top-0 flex items-center justify-between bg-[#302537] px-5 py-4">
        <h3 className="font-serif text-xl text-amber-100">Prévisualisation</h3>
        <button type="button" onClick={() => previewRef.current.close()}>Fermer</button>
      </div>
      <div lang="fr" className="rp-preview prose prose-invert max-w-none px-5 py-4" dangerouslySetInnerHTML={{ __html: preview || '' }} />
    </dialog>
  </>
}
