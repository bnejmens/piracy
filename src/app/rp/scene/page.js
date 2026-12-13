// src/app/rp/scene/page.js
'use client'

import styles from './writer.module.css'
import ImageDialog, { imageUrl, renderImage } from './ImageDialog'
import SoundTrigger from '@/components/audio/SoundTrigger'
import WritingMusic from './WritingMusic'
import { countWords, useRpDraft } from './useRpDraft'
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import ColorPalette from '@/components/ColorPalette'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import DOMPurify from 'isomorphic-dompurify'
import { supabase } from '@/lib/supabaseClient'
import YouTubePlaylistPlayer from '@/components/offrecords/YouTubePlaylistPlayer'
import Bipolar from '@/components/PersonalityTraitScale'
import SiteTopbar, { CHARACTER_EVENT } from '@/components/SiteTopbar'
import RpInvestigation from '@/components/RpInvestigation'
import RpPostReader from '@/components/RpPostReader'

 // Autoriser uniquement les iframes de Youtube/Vimeo (et durcir leurs attributs)
 const IFRAME_HOST_OK = /(^|\.)((youtube\.com)|(youtube-nocookie\.com)|(youtu\.be)|(player\.vimeo\.com))$/i;
 DOMPurify.addHook('uponSanitizeElement', (node, data) => {
   if (data.tagName === 'iframe') {
     const src = node.getAttribute('src') || '';
     let hostOk = false;
     try {
       const u = new URL(src, 'https://x');
       hostOk = IFRAME_HOST_OK.test(u.hostname);
     } catch {}
     if (!hostOk) {
       node.parentNode && node.parentNode.removeChild(node);
       return;
     }
     node.setAttribute('loading', 'lazy');
     node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
     node.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
     node.setAttribute('frameborder', '0');
     node.setAttribute('allowfullscreen', '');
     // largeur responsive gérée en CSS; on n'impose pas width/height ici
   }
 });

/* ------------ Réglages “verre flou” ------------ */
const GLASS = {
  left:      { bg: 'rgba(0,0,0,0.4)',  blur: '2px'  },
  editor:    { bg: 'rgba(255,255,255,0.12)', blur: '10px' },
  right:     { bg: 'rgba(255,255,255,0.15)', blur: '80px' },
  cardMine:  { bg: 'rgba(255,255,255,0.12)', blur: '14px' },
  cardOther: { bg: 'rgba(255,255,255,0.10)', blur: '8px'  },
}
const frost = v => ({ backgroundColor: v.bg, backdropFilter: `blur(${v.blur})`, WebkitBackdropFilter: `blur(${v.blur})` })

/* -------------------- BBCode -> HTML -------------------- */
function bbcodeToHtml(src) {
  if (!src) return ''
  // 3.a) Capturer les iframes « bruts » collés par l’utilisateur (YouTube/Vimeo only)
  let s = src.replace(/<iframe([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/iframe>/gi,
   (_, pre, url, post) => {
     const attrs = `${pre} ${post}`.toLowerCase();
     const w = (attrs.match(/\bwidth=["']?(\d{2,4})["']?/)||[])[1];
     const h = (attrs.match(/\bheight=["']?(\d{2,4})["']?/)||[])[1];
     const opts = [
       w ? `width=${w}` : null,
       h ? `height=${h}` : null
     ].filter(Boolean).join(' ');
     if (/youtube|youtu\.be|youtube-nocookie/i.test(url)) return `[youtube ${opts}]${url}[/youtube]`.trim();
     if (/vimeo\.com/i.test(url)) return `[vimeo ${opts}]${url}[/vimeo]`.trim();
     return '';
   }
 );
  // 3.b) Échapper le reste normalement
  s = s.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  s = s.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>')
  s = s.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>')
  s = s.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>')
  s = s.replace(/\[s\]([\s\S]*?)\[\/s\]/gi, '<s>$1</s>')
  s = s.replace(/\[h2\]([\s\S]*?)\[\/h2\]/gi, '<h2>$1</h2>')
  s = s.replace(/\[hr\]/gi, '<hr/>')
  s = s.replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, '<blockquote>$1</blockquote>')
  s = s.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, '<pre><code>$1</code></pre>')
  s = s.replace(/\[color=([#a-z0-9]+)\]([\s\S]*?)\[\/color\]/gi, '<span style="color:$1">$2</span>')
  s = s.replace(/\[size=(\d{1,2})\]([\s\S]*?)\[\/size\]/gi, (_, n, inner) => `<span style="font-size:${Math.max(10,Math.min(+n,48))}px">${inner}</span>`)
  s = s.replace(/\[center\]([\s\S]*?)\[\/center\]/gi, '<div style="text-align:center">$1</div>')
  s = s.replace(/\[left\]([\s\S]*?)\[\/left\]/gi,   '<div style="text-align:left">$1</div>')
  s = s.replace(/\[right\]([\s\S]*?)\[\/right\]/gi, '<div style="text-align:right">$1</div>')
  s = s.replace(/\[ul\]([\s\S]*?)\[\/ul\]/gi, (_, body) => `<ul>${body.replace(/\[li\]([\s\S]*?)\[\/li\]/gi,'<li>$1</li>')}</ul>`)
  s = s.replace(/\[ol\]([\s\S]*?)\[\/ol\]/gi, (_, body) => `<ol>${body.replace(/\[li\]([\s\S]*?)\[\/li\]/gi,'<li>$1</li>')}</ol>`)
  s = s.replace(/\[url=(https?:\/\/[^\]]+)\]([\s\S]*?)\[\/url\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>')
 // Si un [youtube]/[vimeo] est entouré par [center], convertir en option align=center
 s = s.replace(/\[center\]\s*(\[youtube[^\]]*\][\s\S]*?\[\/youtube\])\s*\[\/center\]/gi,
   (_, inner) => inner.replace(/\[youtube(\s+[^\]]+)?\]/i, (m, opts='') => `[youtube align=center${opts||''}]`)
 );
 s = s.replace(/\[center\]\s*(\[vimeo[^\]]*\][\s\S]*?\[\/vimeo\])\s*\[\/center\]/gi,
   (_, inner) => inner.replace(/\[vimeo(\s+[^\]]+)?\]/i, (m, opts='') => `[vimeo align=center${opts||''}]`)
 );
  s = s.replace(/\[img(?:\s+([^\]]*))?\](https?:\/\/[^\[\]]+)\[\/img\]/gi, renderImage)
  // 3.c) BBCode YouTube/Vimeo → iframe propre (nocookie pour YouTube)
  s = s.replace(/\[youtube(?:\s+([^\]]+))?\]([\s\S]*?)\[\/youtube\]/gi, (_, opts, raw) => {
    const url = String(raw).trim();
    // Essayer d’extraire l'ID si on nous donne une URL « watch », « youtu.be », etc.
    const m = url.match(/(?:v=|\/embed\/|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{6,})/);
    const id = m ? m[1] : null;
    const src = id ? `https://www.youtube-nocookie.com/embed/${id}` : url;
   // parse options: width=..., height=..., align=left|center|right
   const o = Object.fromEntries(String(opts||'').split(/\s+/).map(kv => kv.split('=').map(x=>x?.trim())).filter(x=>x[0]));
   const w = o.width && /^\d+$/.test(o.width) ? `${o.width}px` : null;
   const h = o.height && /^\d+$/.test(o.height) ? `${o.height}px` : null;
   const align = /^(left|center|right)$/.test(o.align||'') ? o.align : null;
   // 🔧 Inline styles fort priorité (comme pour Vimeo)
   const wrapStyles = [];
   if (w) wrapStyles.push(`width:${w}`);
   if (align === 'center') { wrapStyles.push('margin-left:auto','margin-right:auto'); }
   if (align === 'right')  { wrapStyles.push('margin-left:auto'); }
   const wrapStyle = wrapStyles.join(';');
   const dataAlign = align ? ` data-align="${align}"` : '';
   const dataFixed = (w || h) ? ` data-fixed="true"` : '';
   const iframeStyle = [h ? `height:${h}` : null].filter(Boolean).join(';');
   return `<div class="video-embed"${dataAlign}${dataFixed}${wrapStyle ? ` style="${wrapStyle}"` : ''}><iframe src="${src}" title="YouTube video player"${iframeStyle ? ` style="${iframeStyle}"` : ''}></iframe></div>`;
  });
  s = s.replace(/\[vimeo(?:\s+([^\]]+))?\]([\s\S]*?)\[\/vimeo\]/gi, (_, opts, raw) => {
    const url = String(raw).trim();
    // On accepte directement les URLs player.vimeo.com (sinon l’utilisateur colle l'URL de partage → à convertir côté UX si besoin)
    const o = Object.fromEntries(String(opts||'').split(/\s+/).map(kv => kv.split('=').map(x=>x?.trim())).filter(x=>x[0]));
   const w = o.width && /^\d+$/.test(o.width) ? `${o.width}px` : null;
   const h = o.height && /^\d+$/.test(o.height) ? `${o.height}px` : null;
   const align = /^(left|center|right)$/.test(o.align||'') ? o.align : null;
   // style inline prioritaire (évite les overrides de .prose)
  const wrapStyles = [];
  if (w) wrapStyles.push(`width:${w}`);
  if (align === 'center') { wrapStyles.push('margin-left:auto','margin-right:auto'); }
  if (align === 'right')  { wrapStyles.push('margin-left:auto'); }
  const wrapStyle = wrapStyles.join(';');
  const dataAlign = align ? ` data-align="${align}"` : '';
   const dataFixed = (w || h) ? ` data-fixed="true"` : '';
   const iframeStyle = [h ? `height:${h}` : null].filter(Boolean).join(';');
   return `<div class="video-embed"${dataAlign}${dataFixed}${wrapStyle ? ` style="${wrapStyle}"` : ''}><iframe src="${url}" title="Vimeo player"${iframeStyle ? ` style="${iframeStyle}"` : ''}></iframe></div>`;
  });
  s = s.replace(/\r?\n/g, '<br/>')
  return s
}
 const ALLOWED_TAGS = ['a','b','strong','i','em','u','s','blockquote','pre','code','span','div','ul','ol','li','br','hr','img','h2','p','iframe']
 const ALLOWED_ATTR = [
   'href','target','rel','style','src','alt','title','width','height',
   // iframe
   'allow','allowfullscreen','frameborder','referrerpolicy','loading'
 ];
const POSTS_PER_PAGE = 20
const POST_COLUMNS = 'id, topic_id, author_id, author_character_id, content_raw, content_html, created_at'

/* --------------------------- Page RP --------------------------- */
export default function RPPage() {
  const router = useRouter()

  // session + profil
  const [session, setSession] = useState(null)

  // identités

  // Persos du compte
  const [postAsCharId, setPostAsCharId] = useState(null)
  const [dialogueColors, setDialogueColors] = useState({})
  const dialogueColor = dialogueColors[postAsCharId]

  // Sujets & posts
  const [topics, setTopics] = useState([])
  const TOPICS_PER_PAGE = 10
  const [topicsPage, setTopicsPage] = useState(1)
  const [activeTopic, setActiveTopic] = useState(null)
  const [posts, setPosts] = useState([])
  const [postPage, setPostPage] = useState({ topicId: null, number: 1, total: 0 })
  const [postsLoading, setPostsLoading] = useState(false)
  const [postsError, setPostsError] = useState('')
  const postsRequest = useRef(0)
  const postsScroll = useRef(null)
  useLayoutEffect(() => {
    const pane = postsScroll.current
    if (!pane) return
    function positionPage() {
      const last = postPage.toEnd && Array.from(pane.querySelectorAll('[data-rp-reply]')).at(-1)
      pane.scrollTop = last ? pane.scrollTop + last.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8 : 0
    }
    if (pane.clientHeight || typeof ResizeObserver === 'undefined') {
      positionPage()
      return
    }
    // On mobile the reading pane can be hidden when the reply is published.
    const observer = new ResizeObserver(() => {
      if (!pane.clientHeight) return
      observer.disconnect()
      positionPage()
    })
    observer.observe(pane)
    return () => observer.disconnect()
  }, [postPage])

  const [reader, setReader] = useState(null)
  const [readerTextSize, setReaderTextSize] = useState(19)
  const readerTrigger = useRef(null)

  function prepareReaderPost(post) {
    return {
      ...post,
      html: DOMPurify.sanitize(post.content_html || '', {
        ALLOWED_TAGS, ALLOWED_ATTR,
        ADD_TAGS: ['iframe'],
        ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'referrerpolicy', 'loading'],
      }),
    }
  }

  function openPostReader(event, postId) {
    readerTrigger.current = event.currentTarget.closest('article')?.querySelector('[data-reader-trigger]')
    setReader({
      postId,
      topicId: activeTopic.id,
      posts: posts.map(prepareReaderPost),
      hasPrevious: postPage.number > 1,
      hasNext: postPage.number * POSTS_PER_PAGE < postPage.total,
    })
  }

  async function loadReaderPosts(topicId, direction, boundary) {
    const previous = direction === 'previous'
    const op = previous ? 'lt' : 'gt'
    const { created_at: time, id } = boundary
    const { data, error } = await supabase.from('rp_posts')
      .select(POST_COLUMNS)
      .eq('topic_id', topicId)
      .or(`created_at.${op}.${time},and(created_at.eq.${time},id.${op}.${id})`)
      .order('created_at', { ascending: !previous })
      .order('id', { ascending: !previous })
      .limit(POSTS_PER_PAGE + 1)
    if (error) throw error
    const batch = data.slice(0, POSTS_PER_PAGE)
    if (previous) batch.reverse()
    return { posts: batch.map(prepareReaderPost), hasMore: data.length > POSTS_PER_PAGE }
  }

  function closePostReader() {
    setReader(null)
    readerTrigger.current?.focus({ preventScroll: true })
  }
  const [investigationState, setInvestigationState] = useState({ topicId: null, items: [], error: '' })
  const investigationRequest = useRef(0)
  const investigationWrites = useRef(0)
  const investigationTopicId = activeTopic?.id
  const investigationUserId = session?.user?.id
  const investigations = investigationState.topicId === investigationTopicId ? investigationState.items : []
  const investigationsByPost = new Map(investigations.filter(item => item.postId).map(item => [item.postId, item]))

  useEffect(() => {
    if (!investigationTopicId || !investigationUserId) return
    let active = true

    const refresh = async () => {
      if (investigationWrites.current) return
      const request = ++investigationRequest.current
      const { data, error } = await supabase.rpc('rp_investigation_action', { p_topic: investigationTopicId })
      if (!active || request !== investigationRequest.current) return
      setInvestigationState(previous => ({
        topicId: investigationTopicId,
        items: error && previous.topicId === investigationTopicId ? previous.items : data || [],
        error: error?.message || '',
      }))
    }

    refresh()
    const timer = window.setInterval(() => { if (!document.hidden) refresh() }, 15000)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [investigationTopicId, investigationUserId])

  const actOnInvestigation = async (action, payload) => {
    ++investigationRequest.current
    ++investigationWrites.current
    try {
      const { data, error } = await supabase.rpc('rp_investigation_action', {
        p_topic: investigationTopicId, p_action: action, p_data: payload,
      })
      if (error) throw error
      setInvestigationState(previous => previous.topicId === investigationTopicId
        ? { topicId: investigationTopicId, items: data || [], error: '' }
        : previous)
    } finally {
      --investigationWrites.current
    }
  }
  const [soundtrack, setSoundtrack] = useState(null)
  const [soundtrackOpen, setSoundtrackOpen] = useState(false)
  const [soundtrackTracks, setSoundtrackTracks] = useState([])
  const [soundtrackChoices, setSoundtrackChoices] = useState([])
  const [soundtrackEditorOpen, setSoundtrackEditorOpen] = useState(false)
  const [soundtrackChoiceId, setSoundtrackChoiceId] = useState('')
  const [soundtrackSaving, setSoundtrackSaving] = useState(false)
  const [soundtrackError, setSoundtrackError] = useState('')
const [sceneMenuOpen, setSceneMenuOpen] = useState(false)
const [zonesMenuOpen, setZonesMenuOpen] = useState(false)
const [expandedZoneId, setExpandedZoneId] = useState(null)
const [sceneSearch, setSceneSearch] = useState('')
const [mobilePane, setMobilePane] = useState('read')
const [places, setPlaces] = useState([])
const [zones, setZones] = useState([])
const [participantsIndex, setParticipantsIndex] = useState({})

  const draftKey = session?.user?.id && activeTopic?.id && postAsCharId
    ? `always:rp:draft:${session.user.id}:${postAsCharId}:${activeTopic.id}` : null

  // Edit/Delete post
  const [editingPostId, setEditingPostId] = useState(null)


// --- fiche "profil posteur" (perso si dispo, sinon profil user)
const [viewer, setViewer] = useState(null); // { type: 'char'|'user', data: {...} }

async function openPosterCard(authorId, authorCharacterId) {
  try {
    if (authorCharacterId) {
      // charger le PERSONNAGE complet (comme Members)
      const { data: ch, error: e1 } = await supabase
        .from('characters')
        .select(`
          id, user_id, name, orientation, avatar_url, bio, created_at,
          age, occupation, traits,
          companion_name, companion_avatar_url, companion_description,
          character_relationships:character_relationships!character_id (
            id, type, other_character_id,
            other:other_character_id ( id, name, avatar_url )
          )
        `)
        .eq('id', authorCharacterId)
        .maybeSingle();
      if (e1) throw e1;

      // nom du joueur
      let ownerName = 'Joueur';
      if (ch?.user_id) {
        const { data: owner } = await supabase
          .from('v_member_directory')
          .select('pseudo')
          .eq('user_id', ch.user_id)
          .maybeSingle();
        ownerName = owner?.pseudo?.trim() || ownerName;
      }

      setViewer({ type: 'char', data: { ...ch, ownerName } });
    } else {
      // pas de perso : simple profil utilisateur
      const { data: p, error: e2 } = await supabase
        .from('v_member_directory')
        .select('user_id, pseudo, avatar_url')
        .eq('user_id', authorId)
        .maybeSingle();
      if (e2) throw e2;
      setViewer({ type: 'user', data: p });
    }
  } catch (err) {
    alert(err.message || 'Impossible de charger la fiche.');
  }
}



  // Une playlist privée ou supprimée ne doit jamais apparaître dans un RP public.
  useEffect(() => {
    let cancelled = false
    setSoundtrack(null)
    setSoundtrackTracks([])
    setSoundtrackOpen(false)
    const id = activeTopic?.soundtrack_playlist_id
    if (!id) return
    supabase.from('off_playlists')
      .select('id,title,cover_url,character_id,owner_id')
      .eq('id', id)
      .eq('is_public', true)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (cancelled || error || !data) return
        let creator = 'Joueur'
        if (data.character_id) {
          const { data: character } = await supabase.from('characters')
            .select('name').eq('id', data.character_id).maybeSingle()
          creator = character?.name || creator
        } else if (data.owner_id) {
          const { data: owner } = await supabase.from('v_member_directory')
            .select('pseudo').eq('user_id', data.owner_id).maybeSingle()
          creator = owner?.pseudo || creator
        }
        if (!cancelled) setSoundtrack({ ...data, creator })
      })
    return () => { cancelled = true }
  }, [activeTopic?.id, activeTopic?.soundtrack_playlist_id])

  useEffect(() => {
    if (!soundtrackOpen || !soundtrack?.id) return
    let cancelled = false
    supabase.from('off_tracks')
      .select('id,video_id,title,created_at')
      .eq('playlist_id', soundtrack.id)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) setSoundtrackError(error.message)
        setSoundtrackTracks(data || [])
      })
    return () => { cancelled = true }
  }, [soundtrackOpen, soundtrack?.id])

  const editSoundtrack = async () => {
    if (!activeTopic || !session || activeTopic.is_archived) return
    setSoundtrackError('')
    setSoundtrackChoiceId(activeTopic.soundtrack_playlist_id || '')
    const { data, error } = await supabase.from('off_playlists')
      .select('id,title').eq('is_public', true)
      .order('created_at', { ascending: false }).limit(300)
    if (error) { setSoundtrackError(error.message); return }
    setSoundtrackChoices(data || [])
    setSoundtrackEditorOpen(true)
  }

  const saveSoundtrack = async () => {
    if (!activeTopic?.id || activeTopic.is_archived || soundtrackSaving) return
    setSoundtrackSaving(true)
    setSoundtrackError('')
    const { data, error } = await supabase.from('rp_topics')
      .update({ soundtrack_playlist_id: soundtrackChoiceId || null })
      .eq('id', activeTopic.id)
      .select('id,soundtrack_playlist_id').single()
    setSoundtrackSaving(false)
    if (error) { setSoundtrackError(error.message); return }
    setActiveTopic(t => t && t.id === data.id ? { ...t, soundtrack_playlist_id: data.soundtrack_playlist_id } : t)
    setTopics(all => all.map(t => t.id === data.id ? { ...t, soundtrack_playlist_id: data.soundtrack_playlist_id } : t))
    setSoundtrackEditorOpen(false)
  }

  useEffect(() => {
    const onCharacterChanged = event => {
      if (event.detail?.characterId) setPostAsCharId(event.detail.characterId)
    }
    window.addEventListener(CHARACTER_EVENT, onCharacterChanged)
    return () => window.removeEventListener(CHARACTER_EVENT, onCharacterChanged)
  }, [])

  // Boot
  useEffect(() => {
    const run = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth'); return }
      setSession(session)

      const { data: myProfile } = await supabase
        .from('profiles').select('active_character_id').eq('user_id', session.user.id).maybeSingle()

      // Mes personnages actifs
      const { data: chars } = await supabase
        .from('characters')
        .select('id, name, avatar_url, is_active, dialogue_color')
        .eq('user_id', session.user.id)
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
      setDialogueColors(Object.fromEntries((chars || []).map(c => [c.id, c.dialogue_color])))
      setPostAsCharId(chars?.find(c => c.is_active)?.id || chars?.find(c => c.id === myProfile?.active_character_id)?.id || chars?.[0]?.id || null)

      await loadTopics()
    }
    run()
  }, [router])

  /* ---------- DATA ---------- */


const loadTopics = async () => {
  const { data, error } = await supabase
    .from('rp_topics')
    .select('id,title,created_at,updated_at,author_id,created_by,location_id,soundtrack_playlist_id,is_archived,archived_at')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) {
    console.error(error)
    return
  }

  const list = data || []
  setTopics(list)

  const [zonesResult, placesResult] = await Promise.all([
    supabase.from('rp_zones').select('id,name').eq('is_active', true),
    supabase.from('rp_locations').select('id,zone_id,name,image_url').eq('is_active', true),
  ])

  if (!zonesResult.error) setZones(zonesResult.data || [])
  if (!placesResult.error) setPlaces(placesResult.data || [])

  if (list.length) {
    const { data: entries, error: postsError } = await supabase.rpc('always_rp_authors', {
      p_topics: list.map(t=>t.id),
    })
    if (!postsError) {
      const byTopic = new Map()
      for (const row of entries || []) {
        if (!row.author_character_id) continue
        if (!byTopic.has(row.topic_id)) byTopic.set(row.topic_id,new Map())
        byTopic.get(row.topic_id).set(row.author_character_id,{
          id:row.author_character_id, name:row.name, avatar_url:row.avatar_url,
        })
      }
      setParticipantsIndex(Object.fromEntries(
        [...byTopic].map(([topicId, authors])=>[topicId,[...authors.values()]])
      ))
    }

    const requested = new URLSearchParams(
      window.location.search
    ).get('topic')

    const first = list.find(t => t.id === requested) || list[0]

    setActiveTopic(first)
    await loadPosts(first.id, undefined, { toEnd: true })
  }
}


  const loadPosts = async (topicId, requestedPage, { toEnd = false } = {}) => {
    const request = ++postsRequest.current
    setPostsLoading(true)
    setPostsError('')
    try {
      const { count, error: countError } = await supabase.from('rp_posts')
        .select('id', { count: 'exact', head: true }).eq('topic_id', topicId)
      if (request !== postsRequest.current) return
      if (countError) throw countError
      const total = count || 0
      const lastPage = Math.max(1, Math.ceil(total / POSTS_PER_PAGE))
      const number = Math.min(requestedPage ?? lastPage, lastPage)
      const offset = (number - 1) * POSTS_PER_PAGE
      const { data, error } = await supabase.from('rp_posts')
        .select(POST_COLUMNS)
        .eq('topic_id', topicId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + POSTS_PER_PAGE - 1)
      if (request !== postsRequest.current) return
      if (error) throw error
      setPosts(data || [])
      setPostPage({ topicId, number, total, toEnd })
    } catch (error) {
      if (request === postsRequest.current) setPostsError(error.message || 'Impossible de charger les réponses.')
    } finally {
      if (request === postsRequest.current) setPostsLoading(false)
    }
  }

  const createTopic = async () => {
    const title = prompt('Titre du nouveau sujet ?')
    if (!title) return
    const { data, error } = await supabase
      .from('rp_topics')
      .insert({ title, author_id: session?.user?.id })
      .select('id, title, created_at, author_id, is_archived, archived_at')
      .single()
    if (error) { alert(error.message); return }
    setTopics(t => [data, ...t])
    setActiveTopic(data)
    await loadPosts(data.id)
  }

  const publishPost = async (raw) => {
    if (activeTopic?.is_archived) { alert('Ce RP est archivé et ne peut plus recevoir de messages.'); return; }
    const postRequestAtPublish = postsRequest.current
    const chosenCharId = postAsCharId
    if (!raw.trim() || !activeTopic || !chosenCharId || !session) {
      alert("Choisis un personnage et un sujet, puis écris un message.")
      return
    }

 const processedHtml = DOMPurify.sanitize(bbcodeToHtml(raw), {
   ALLOWED_TAGS, ALLOWED_ATTR,
   ADD_TAGS: ['iframe'],
   ADD_ATTR: ['allow','allowfullscreen','frameborder','referrerpolicy','loading']
 })
    const payload = {
      topic_id: activeTopic.id,
      author_id: session.user.id,
      author_user_id: session.user.id,
      author_character_id: chosenCharId,
      content_raw: raw,
      content_html: processedHtml,
    }

    const { data, error } = await supabase
      .from('rp_posts')
      .insert(payload)
      .select('id, topic_id, author_id, author_character_id, content_raw, content_html, created_at')
      .single()
    if (error) { alert(error.message); return }

    if (String(data.author_character_id) !== String(chosenCharId)) {
      console.warn('Mismatch author_character_id after insert', { chosenCharId, data })
    }

    if (chosenCharId) {
      const { data: joinedCharacter } = await supabase
        .from('characters')
        .select('id,name,avatar_url')
        .eq('id', chosenCharId)
        .maybeSingle()
      if (joinedCharacter) {
        setParticipantsIndex(current => {
          const previous = current[activeTopic.id] || []
          if (previous.some(person => person.id === joinedCharacter.id)) return current
          return { ...current, [activeTopic.id]: [...previous, joinedCharacter] }
        })
      }
    }
    if (postRequestAtPublish === postsRequest.current) {
      await loadPosts(data.topic_id, undefined, { toEnd: true })
    }
    return true
  }

  /* ---------- EDIT / DELETE POST ---------- */
  const startEditPost = (p) => {
    if (activeTopic?.is_archived) return;
    setEditingPostId(p.id)
  }
  const cancelEditPost = () => setEditingPostId(null)
  const saveEditPost = async (editingRaw) => {
    if (activeTopic?.is_archived) { alert('Ce RP est archivé et ses posts ne sont plus modifiables.'); return; }
    if (!editingPostId || !editingRaw.trim()) return
 const processedHtml = DOMPurify.sanitize(bbcodeToHtml(editingRaw), {
   ALLOWED_TAGS, ALLOWED_ATTR,
   ADD_TAGS: ['iframe'],
   ADD_ATTR: ['allow','allowfullscreen','frameborder','referrerpolicy','loading']
 })
    const { data, error } = await supabase
      .from('rp_posts')
      .update({ content_raw: editingRaw, content_html: processedHtml })
      .eq('id', editingPostId)
      .select('id, topic_id, author_id, author_character_id, content_raw, content_html, created_at')
      .single()
    if (error) { alert(error.message); return }
    setPosts(ps => ps.map(p => p.id === editingPostId ? data : p))
    setEditingPostId(current => current === editingPostId ? null : current)
    return true
  }
  const deletePost = async (postId) => {
    if (activeTopic?.is_archived) { alert('Ce RP est archivé et ses posts ne peuvent plus être supprimés.'); return; }
    if (!confirm('Supprimer ce post ?')) return
    const postRequestAtDelete = postsRequest.current
    const { error } = await supabase.from('rp_posts').delete().eq('id', postId)
    if (error) { alert(error.message); return }
    setPosts(ps => ps.filter(p => p.id !== postId))
    if (activeTopic?.id && postRequestAtDelete === postsRequest.current) await loadPosts(activeTopic.id, postPage.number)
  }

  /* ---------- EDIT / DELETE TOPIC ---------- */
  const renameTopic = async (t) => {
    if (t.is_archived) { alert('Réouvre ce RP depuis sa sous-zone pour le modifier.'); return; }
    const next = prompt('Nouveau titre ?', t.title)
    if (!next || !next.trim()) return
    const { data, error } = await supabase
      .from('rp_topics')
      .update({ title: next.trim() })
      .eq('id', t.id)
      .select('id,title,created_at,updated_at,author_id,created_by,location_id,soundtrack_playlist_id,is_archived,archived_at')
      .single()
    if (error) { alert(error.message); return }
    setTopics(ts => ts.map(x => x.id === t.id ? data : x))
    if (activeTopic?.id === t.id) setActiveTopic(data)
  }
  const removeTopic = async (t) => {
    if (t.is_archived) { alert('Réouvre ce RP depuis sa sous-zone avant de le supprimer.'); return; }
    if (!confirm('Supprimer ce sujet et tous ses posts ?')) return
    const { error } = await supabase.from('rp_topics').delete().eq('id', t.id)
    if (error) { alert(error.message); return }
    setTopics(ts => ts.filter(x => x.id !== t.id))
    if (activeTopic?.id === t.id) { ++postsRequest.current; setActiveTopic(null); setPosts([]) }
  }

  /* ---------- OUTILS ---------- */
  const pageCount = Math.max(1, Math.ceil(topics.length / TOPICS_PER_PAGE))
  const pageStart = (topicsPage - 1) * TOPICS_PER_PAGE
  const visibleTopics = topics.slice(pageStart, pageStart + TOPICS_PER_PAGE)

// ---------- NAVIGATION DES SCÈNES ----------

  const locationById = new Map(
    places.map(l => [l.id, l])
  )

  const zoneById = new Map(
    zones.map(z => [z.id, z])
  )

  const placeLabel = topic => {
    const location = locationById.get(topic?.location_id)
    const zone = zoneById.get(location?.zone_id)

    return (
      [zone?.name, location?.name]
        .filter(Boolean)
        .join(' · ') ||
      'Ancien RP · lieu non renseigné'
    )
  }

  const activeLocation = locationById.get(
    activeTopic?.location_id
  )

  const filteredScenes = topics.filter(topic => {
    const searchable = [
      topic.title,
      placeLabel(topic),
      ...(participantsIndex[topic.id] || [])
        .map(c => c.name),
    ]
      .join(' ')
      .toLocaleLowerCase('fr')

    return searchable.includes(
      sceneSearch.toLocaleLowerCase('fr').trim()
    )
  })

  const chooseScene = async topic => {
    setSceneMenuOpen(false)
    setActiveTopic(topic)
    setMobilePane('read')

    window.history.replaceState(
      null,
      '',
      `/rp/scene?topic=${encodeURIComponent(topic.id)}`
    )

    await loadPosts(topic.id, undefined, { toEnd: true })
  }

  const themeKey = session?.user?.id ? 'always:rp:writer-theme:' + session.user.id : null
  const [theme, setTheme] = useState('dark')
  useLayoutEffect(() => {
    if (!themeKey) return
    try { setTheme(localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark') }
    catch { setTheme('dark') }
  }, [themeKey])

  function chooseTheme(next) {
    setTheme(next)
    if (!themeKey) return
    try { localStorage.setItem(themeKey, next) }
    catch { /* La préférence reste disponible pour la session. */ }
  }

  const themeControls = (
    <div className={styles.themes} role="group" aria-label="Thème de lecture et de rédaction">
      <button type="button" aria-label="Thème sombre" title="Thème sombre" aria-pressed={theme === 'dark'} onClick={() => chooseTheme('dark')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A9 9 0 0 1 9.8 3.5a9 9 0 1 0 10.7 10.7Z" /></svg>
        <span>Sombre</span>
      </button>
      <button type="button" aria-label="Thème clair" title="Thème clair" aria-pressed={theme === 'light'} onClick={() => chooseTheme('light')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
        <span>Clair</span>
      </button>
    </div>
  )

  const sceneInfo = useRef(null)
  const participants = participantsIndex[activeTopic?.id] || []
  const canEditMusic = activeTopic && !activeTopic.is_archived && session &&
    (activeTopic.author_id === session.user.id || activeTopic.created_by === session.user.id)
  function closeSceneMenus() {
    setSceneMenuOpen(false)
    setZonesMenuOpen(false)
  }

  /* ---------- RENDER ---------- */
  return (
    
<main className="fixed inset-0 flex min-h-0 flex-col overflow-hidden bg-[#110e19] text-[#f4e7d2]">

  {/* Ambiance commune à l'accueil RP */}
  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(114,81,126,.3),transparent_58%),linear-gradient(135deg,#1e1728,#100e17_70%)]" />

  {activeLocation?.image_url && (
    <div
      className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20"
      style={{
        backgroundImage: `url("${activeLocation.image_url}")`
      }}
    />
  )}

  <SiteTopbar title="Scènes RP" />
  <div className="relative z-30 shrink-0 border-b border-amber-200/15 bg-[#17111f]/90 px-2 py-1.5 sm:px-4">
    <div className="mx-auto flex max-w-[1650px] flex-wrap items-center gap-1 lg:flex-nowrap lg:gap-2">
      <button
        onClick={() => {
  setSceneMenuOpen(v => !v)
  setZonesMenuOpen(false)
}}
        aria-expanded={sceneMenuOpen}
        className="rounded-lg border border-amber-300/35 bg-amber-200/10 px-2 py-1.5 text-sm text-amber-100 hover:bg-amber-200/20"
      >
        <span className="hidden sm:inline">Tous les </span>RP ▾
      </button>

      <nav className="flex flex-wrap gap-1 text-sm">

       
<div className="relative">
  <button
    type="button"
    onClick={() => {
      setZonesMenuOpen(v => !v)
      setSceneMenuOpen(false)
    }}
    aria-expanded={zonesMenuOpen}
    className="rounded-lg px-2 py-1.5 text-amber-50 hover:bg-white/10"
  >
    Zones<span className="hidden sm:inline"> RP</span> ▾
  </button>
  
{zonesMenuOpen && (
  <div className="absolute -left-16 top-full z-50 mt-2 w-72 max-w-[calc(100vw-1rem)] max-h-[75vh] overflow-y-auto rounded-xl border border-amber-200/25 bg-[#241b30] p-2 shadow-2xl sm:left-0 sm:right-auto">

    {/* Retour à l'accueil des quatre zones */}
    <button
      type="button"
      onClick={() => {
        setZonesMenuOpen(false)
        router.push('/rp')
      }}
      className="w-full rounded-lg border-b border-amber-200/15 px-3 py-3 text-left text-sm font-medium text-amber-200 hover:bg-white/10"
    >
      ← Toutes les zones
    </button>

    {/* Les quatre zones et leurs sous-zones */}
    {zones.map(zone => {
      const zonePlaces = places.filter(
        place => place.zone_id === zone.id
      )

      const isExpanded = expandedZoneId === zone.id

      return (
        <div
          key={zone.id}
          className="border-t border-amber-200/10"
        >
          <button
            type="button"
            onClick={() =>
              setExpandedZoneId(isExpanded ? null : zone.id)
            }
            aria-expanded={isExpanded}
            className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-semibold text-amber-100 hover:bg-white/10"
          >
            <span>{zone.name}</span>
            <span>{isExpanded ? '⌃' : '⌄'}</span>
          </button>

          {isExpanded && (
            <div className="mb-2 ml-3 border-l border-amber-300/25 pl-2">
              {zonePlaces.map(place => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => {
                    setZonesMenuOpen(false)
                    router.push(
                      `/rp?location=${encodeURIComponent(place.id)}`
                    )
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-amber-50/80 hover:bg-amber-200/10 hover:text-amber-100"
                >
                  <span>{place.name}</span>
                  <span className="text-amber-300/60">→</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )
    })}
  </div>
)}
</div>



      </nav>
      <div className="order-first flex w-full min-w-0 items-center gap-2 lg:order-none lg:ml-2 lg:w-auto lg:flex-1 lg:border-l lg:border-white/15 lg:pl-4">
        <h2 className="min-w-0 flex-1 truncate font-serif text-lg text-amber-100 xl:text-xl" title={activeTopic?.title}>
          {activeTopic?.title || 'Lecture RP'}
        </h2>
        {activeTopic?.is_archived && <span className="text-xs text-amber-200">Archivé</span>}
    {/* Navigation téléphone */}
    <div className="flex shrink-0 gap-1 lg:hidden">

      <button
        onClick={() => setMobilePane('read')}
        className={`rounded-lg px-3 py-2 text-sm ${
          mobilePane === 'read'
            ? 'bg-amber-300 text-[#231b22]'
            : 'bg-white/10'
        }`}
      >
        Lire
      </button>

      <button
        onClick={() => setMobilePane('write')}
        className={`rounded-lg px-3 py-2 text-sm ${
          mobilePane === 'write'
            ? 'bg-amber-300 text-[#231b22]'
            : 'bg-white/10'
        }`}
      >
        Écrire
      </button>
    </div>
      </div>
      {activeTopic && <button type="button" aria-haspopup="dialog" title="Lieu, participants et bande-son"
        onClick={() => { closeSceneMenus(); sceneInfo.current.showModal() }}
        className="ml-auto shrink-0 rounded-lg px-2 py-2 text-xs text-amber-50 hover:bg-white/10 sm:text-sm">
        Infos <span className="hidden sm:inline">· {participants.length} participant{participants.length > 1 ? 's' : ''}</span>
      </button>}
      {soundtrack && <button type="button" title={'Écouter ' + soundtrack.title} aria-label={'Écouter ' + soundtrack.title}
        onClick={() => { closeSceneMenus(); setSoundtrackError(''); setSoundtrackOpen(true) }}
        className="flex min-w-0 items-center gap-2 rounded-lg border border-amber-200/25 bg-amber-200/10 px-2 py-1.5 text-sm text-amber-100">
        ♫ <span className="hidden max-w-[9rem] truncate sm:block">{soundtrack.title}</span>
      </button>}
      {canEditMusic && <button type="button" title={soundtrack ? 'Modifier la bande-son' : 'Ajouter une bande-son'}
        aria-label={soundtrack ? 'Modifier la bande-son' : 'Ajouter une bande-son'}
        onClick={() => { closeSceneMenus(); editSoundtrack() }}
        className="shrink-0 rounded-lg border border-white/15 px-2 py-1 text-sm hover:bg-white/10">
        {soundtrack ? '✎' : '+ ♫'}
      </button>}
    </div>

    {/* Menu déroulant des scènes */}
    {sceneMenuOpen && (
      <div className="absolute left-2 right-2 top-full z-50 mt-2 max-h-[70dvh] overflow-y-auto rounded-2xl border border-amber-200/25 bg-[#241b30] shadow-2xl sm:left-4 sm:right-auto sm:w-[520px]">

        <div className="border-b border-amber-200/15 p-3">

          <div className="mb-2 flex items-center justify-between">
            <strong className="font-serif text-lg text-amber-100">
              Explorer les RP
            </strong>

            <button onClick={() => setSceneMenuOpen(false)} className="rounded-lg px-2 py-1 hover:bg-white/10">
              Fermer ×
            </button>
          </div>

          <input
            value={sceneSearch}
            onChange={e => setSceneSearch(e.target.value)}
            placeholder="Titre, lieu ou personnage…"
            className="w-full rounded-lg border border-amber-200/20 bg-black/25 px-3 py-2 text-sm text-white outline-none focus:border-amber-300"
          />
        </div>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto p-3">

          {filteredScenes.map(topic => (
            <div
              key={topic.id}
              className={`rounded-xl border p-3 ${
                topic.id === activeTopic?.id
                  ? 'border-amber-300/50 bg-amber-300/10'
                  : 'border-white/10 bg-white/5'
              }`}
            >

              <button
                onClick={() => chooseScene(topic)}
                className="w-full text-left"
              >
                <div className="font-serif text-base text-amber-50">
                  {topic.title}
                </div>

                <div className="mt-1 text-xs text-amber-200/75">
                  {placeLabel(topic)}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(participantsIndex[topic.id] || []).map(character => (
                    <span
                      key={character.id}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-xs text-white/80"
                    >
                      {character.avatar_url ? (
                        <img
                          src={character.avatar_url}
                          alt=""
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : (
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-white/15">
                          {character.name[0]}
                        </span>
                      )}

                      {character.name}
                    </span>
                  ))}

                  {!(participantsIndex[topic.id] || []).length && (
                    <span className="text-xs text-white/45">
                      Aucun post publié
                    </span>
                  )}
                </div>
              </button>

              {!topic.is_archived && (topic.author_id === session?.user?.id ||
                topic.created_by === session?.user?.id) && (
                <div className="mt-2 flex justify-end gap-2 border-t border-white/10 pt-2">
                  <button
                    onClick={() => renameTopic(topic)}
                    className="rounded px-2 py-1 text-xs hover:bg-white/10"
                  >
                    Renommer
                  </button>

                  <button
                    onClick={() => removeTopic(topic)}
                    className="rounded px-2 py-1 text-xs text-rose-200 hover:bg-rose-400/10"
                  >
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          ))}

          {!filteredScenes.length && (
            <p className="p-4 text-sm text-white/60">
              Aucun RP trouvé.
            </p>
          )}
        </div>

        <div className="border-t border-amber-200/15 p-3 text-right">
          <button
            onClick={() => router.push('/rp')}
            className="rounded-lg bg-amber-300 px-3 py-2 text-sm font-semibold text-[#231b22]"
          >
            + Nouveau RP dans une zone
          </button>
        </div>
      </div>
    )}
  </div>

  {activeTopic && (
    <dialog ref={sceneInfo} aria-labelledby="scene-info-title"
      className="m-auto max-h-[85dvh] w-[min(94vw,34rem)] overflow-auto rounded-2xl border border-amber-100/20 bg-[#21182c] text-amber-50 shadow-2xl backdrop:bg-black/65">
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <h2 id="scene-info-title" className="break-words font-serif text-xl text-amber-100">{activeTopic.title}</h2>
        <button type="button" className="rounded-lg border border-white/15 px-3 py-1 text-sm" onClick={() => sceneInfo.current.close()}>Fermer</button>
      </div>
      <p className="px-5 py-2 text-sm text-amber-200/75">{placeLabel(activeTopic)}</p>
      <div className="p-5 pt-2">
        <h3 className="mb-2 text-sm text-white/70">Participants ({participants.length})</h3>
        <div className="flex flex-wrap gap-2">
          {participants.map(character => (
            <button type="button" key={character.id} onClick={() => {
              sceneInfo.current.close()
              openPosterCard(null, character.id)
            }} className="flex max-w-full items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm hover:bg-white/15">
              {character.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={character.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10">{character.name?.[0]}</span>}
              <span className="truncate">{character.name}</span>
            </button>
          ))}
        </div>
      </div>
  {/* Bande-son facultative : seuls les morceaux publics sont présentés. */}
  {activeTopic && (soundtrack || activeTopic.author_id === session?.user?.id || activeTopic.created_by === session?.user?.id) && (
    <div className="relative z-10 shrink-0 border-b border-amber-200/15 bg-[#231a2d]/90 px-3 py-2 lg:px-6">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {soundtrack ? (
          <>
            <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-amber-200/25 bg-[#4c3b54] text-amber-200">
              {soundtrack.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={(() => {
                    try {
                      const u = new URL(soundtrack.cover_url)
                      return ['http:', 'https:'].includes(u.protocol) ? `/api/img?u=${encodeURIComponent(u.href)}` : ''
                    } catch { return '' }
                  })()}
                  alt=""
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={e => { e.currentTarget.style.display = 'none' }}
                />
              ) : <span aria-hidden="true">♫</span>}
            </div>
            <div className="min-w-0 basis-40 flex-1">
              <p className="text-[11px] uppercase tracking-wide text-amber-200/70">Bande-son proposée par l’auteur</p>
              <p className="truncate text-sm font-semibold text-amber-50">{soundtrack.title}</p>
              <p className="truncate text-[11px] text-white/55">Par {soundtrack.creator} · Écoute facultative</p>
            </div>
            <button type="button" onClick={() => { sceneInfo.current.close(); setSoundtrackError(''); setSoundtrackOpen(true) }} className="rounded-lg border border-amber-200/30 bg-amber-200/15 px-3 py-2 text-xs text-amber-100 hover:bg-amber-200/25">▶ Écouter</button>
          </>
        ) : <span className="min-w-0 flex-1 text-xs text-white/55">Aucune bande-son publique pour ce RP.</span>}
        {!activeTopic.is_archived && (activeTopic.author_id === session?.user?.id || activeTopic.created_by === session?.user?.id) && (
          <button type="button" onClick={() => { sceneInfo.current.close(); editSoundtrack() }} className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white/85 hover:bg-white/15">{soundtrack ? 'Modifier la bande-son' : '+ Ajouter une bande-son'}</button>
        )}
      </div>
    </div>
  )}


    </dialog>
  )}

  {/* Deux colonnes sur ordinateur, un panneau sur téléphone */}
  <div className="rp-scene-grid relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-hidden p-2 sm:gap-3 sm:p-3 lg:grid-cols-[minmax(280px,38%)_minmax(0,1fr)]">


        {/* -------- ÉDITEUR -------- */}
        <section
          className={`rp-editor isolate relative rounded-2xl border border-amber-200/20 overflow-hidden flex-col min-h-0 ${
  mobilePane === 'write' ? 'flex' : 'hidden'
} lg:flex`}
style={{
  background: 'rgba(28,20,39,0.91)',
  backdropFilter: 'blur(14px)',
}}
        >
          {activeTopic?.is_archived ? <p className="p-4 text-amber-100">Ce RP est archivé · Lecture seule</p> :
            draftKey ? <SceneWriter key={draftKey} draftKey={draftKey} theme={theme} themeControls={themeControls} activeTopic={activeTopic}
              dialogueColor={dialogueColor} onSubmitPost={publishPost} /> :
            <p className="p-4">{activeTopic ? 'Sélectionne un personnage pour écrire' : 'Sélectionne un sujet pour écrire'}</p>}
        </section>
        
{/* -------- POSTS -------- */}
<section
  className={`rp-posts isolate relative rounded-2xl border border-amber-200/20 overflow-hidden flex-col min-w-0 min-h-0 ${
    mobilePane === 'read' ? 'flex' : 'hidden'
  } lg:flex`}
  style={{
    background: 'rgba(30,23,40,0.90)',
    backdropFilter: 'blur(14px)',
  }}
>

          {activeTopic?.id === postPage.topicId && postPage.total > POSTS_PER_PAGE && (
            <nav aria-label="Pagination des réponses" className="flex shrink-0 items-center justify-center gap-3 border-b border-white/10 px-2 py-1 text-xs sm:text-sm">
              <button type="button" disabled={postsLoading || postPage.number <= 1}
                onClick={() => loadPosts(activeTopic.id, postPage.number - 1)}
                className="min-h-10 rounded-lg px-2 text-amber-100 hover:bg-white/10 disabled:opacity-40">← Précédente</button>
              <span aria-live="polite">Page {postPage.number} / {Math.ceil(postPage.total / POSTS_PER_PAGE)}</span>
              <button type="button" disabled={postsLoading || postPage.number * POSTS_PER_PAGE >= postPage.total}
                onClick={() => loadPosts(activeTopic.id, postPage.number + 1)}
                className="min-h-10 rounded-lg px-2 text-amber-100 hover:bg-white/10 disabled:opacity-40">Suivante →</button>
            </nav>
          )}

          <div ref={postsScroll} className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto p-2 sm:p-4">
            {activeTopic?.id === postPage.topicId && posts.map(p => {
              const mine = p.author_id === session?.user?.id
              return (
                <div key={p.id} data-rp-reply className="min-w-0 space-y-2">
                <article
                         className="relative rounded-2xl border px-4 py-3"
                         style={frost(mine ? GLASS.cardMine : GLASS.cardOther)}>

                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <PostHeader
  authorCharacterId={p.author_character_id}
  createdAt={p.created_at}
  onAvatarClick={p.author_character_id ? () => openPosterCard(p.author_id, p.author_character_id) : undefined}
/>
                    {editingPostId !== p.id && (
                      <div className="ml-auto flex flex-wrap items-center gap-2">
                      <button type="button" data-reader-trigger aria-haspopup="dialog"
                        onClick={event => openPostReader(event, p.id)}
                        className="rounded-lg border border-amber-200/25 px-3 py-2 text-xs text-amber-100 hover:bg-amber-200/10">
                        <span aria-hidden="true">⛶ </span>Agrandir
                      </button>
                  {mine && !activeTopic?.is_archived && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => startEditPost(p)}
                        className="rounded-md border border-white/20 bg-white/10 text-white text-xs px-2 py-1 hover:bg-white/15"
                        title="Éditer le post"
                      >
                        Éditer
                      </button>
                      <button
                        onClick={() => deletePost(p.id)}
                        className="rounded-md bg-rose-500/20 border border-rose-300/40 text-rose-100 text-xs px-2 py-1 hover:bg-rose-500/30"
                        title="Supprimer le post"
                      >
                        Suppr.
                      </button>
                    </div>
                  )}


                      </div>
                    )}
                  </div>

                  {editingPostId === p.id && mine && !activeTopic?.is_archived ? (
                    <SceneWriter key={p.id}
                      draftKey={`always:rp:edit:${session.user.id}:${activeTopic.id}:${p.id}`}
                      activeTopic={activeTopic} theme={theme} themeControls={themeControls}
                      dialogueColor={dialogueColors[p.author_character_id] || '#e6d4a7'}
                      initialText={p.content_raw ?? ''} onCancelEdit={cancelEditPost}
                      onSubmitPost={saveEditPost} />
                  ) : (
                    <>
                      <div
                        className="rp-body prose prose-invert min-w-0 max-w-none cursor-zoom-in break-words prose-headings:mt-4 prose-p:my-2 prose-li:my-1 prose-img:rounded-lg prose-hr:border-white/20"
                        onClick={event => {
                          if (event.target.closest('a, button, input, select, textarea, iframe, video, audio, [contenteditable], [role="button"]')) return
                          if (window.getSelection()?.toString()) return
                          openPostReader(event, p.id)
                        }}
                        dangerouslySetInnerHTML={{ __html: p.content_html }}
                      />
                    </>
                  )}
                </article>
                <RpInvestigation
                  postId={p.id}
                  investigation={investigationsByPost.get(p.id)}
                  canPropose={mine && !activeTopic.is_archived && investigationState.topicId === activeTopic.id && !investigationState.error}
                  archived={activeTopic.is_archived}
                  onAction={actOnInvestigation}
                />
                </div>
              )
            })}
            {investigations.filter(item => !item.postId).map(item => (
              <RpInvestigation key={item.id} investigation={item}
                archived={activeTopic?.is_archived} onAction={actOnInvestigation} />
            ))}
            {activeTopic && investigationState.topicId === activeTopic.id && investigationState.error && (
              <p className="text-xs text-rose-200" role="status">Les enquêtes sont momentanément indisponibles.</p>
            )}
            {activeTopic && !postsLoading && !postsError && postPage.topicId === activeTopic.id && !posts.length && (
              <div className="text-white/60 text-sm">Pas encore de posts.</div>
            )}
            {postsLoading && <p role="status" className="text-sm text-white/60">Chargement des réponses…</p>}
            {activeTopic && postsError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-rose-200">
              {postsError}
              <button type="button" className="underline" onClick={() => loadPosts(activeTopic.id, postPage.topicId === activeTopic.id ? postPage.number : undefined)}>Réessayer</button>
            </div>}
          </div>
        </section>
      </div>

{reader && reader.topicId === activeTopic?.id && (
  <RpPostReader key={reader.postId} theme={theme} themeControls={themeControls} palette={styles.readerPalette} title={activeTopic?.title} initialPosts={reader.posts}
    startPostId={reader.postId} hasPrevious={reader.hasPrevious} hasNext={reader.hasNext}
    loadPosts={(direction, boundary) => loadReaderPosts(reader.topicId, direction, boundary)}
    renderByline={post => <PostHeader authorCharacterId={post.author_character_id} createdAt={post.created_at} />}
    textSize={readerTextSize} onTextSizeChange={setReaderTextSize} onClose={closePostReader} />
)}

{viewer && (
  <ProfileModal viewer={viewer} onClose={() => setViewer(null)} />
)}

{/* Lecteur YouTube vidéo visible, à fermer librement pour reprendre toute la place. */}
{soundtrackOpen && soundtrack && (
  <aside aria-label="Lecteur de bande-son RP" className="fixed bottom-3 right-3 z-50 max-h-[80dvh] w-[min(94vw,430px)] overflow-y-auto overscroll-contain rounded-2xl border border-amber-200/35 bg-[#211729] p-3 text-amber-50 shadow-2xl sm:bottom-5 sm:right-5">
    <div className="mb-2 flex min-w-0 items-center justify-between gap-3">
      <p className="min-w-0 truncate font-serif text-sm text-amber-100">Bande-son : {soundtrack.title}</p>
      <button type="button" onClick={() => setSoundtrackOpen(false)} aria-label="Fermer le lecteur" className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-sm">×</button>
    </div>
    {soundtrackError && <p role="alert" className="mb-2 text-xs text-rose-200">{soundtrackError}</p>}
    <YouTubePlaylistPlayer playlistId={soundtrack.id} tracks={soundtrackTracks} />
    <p className="mt-2 text-[11px] text-white/45">Cette fenêtre reste visible pendant l’écriture. La fermer arrête la musique.</p>
  </aside>
)}

{soundtrackEditorOpen && (
  <div className="fixed inset-0 z-[60] grid place-items-center bg-black/85 p-3 backdrop-blur-md" onMouseDown={e => { if (e.target === e.currentTarget && !soundtrackSaving) setSoundtrackEditorOpen(false) }}>
    <div role="dialog" aria-modal="true" aria-label="Modifier la bande-son RP" className="w-full max-w-lg rounded-2xl border border-amber-200/25 bg-[#2b2036] p-4 text-amber-50 shadow-2xl sm:p-6">
      <h3 className="font-serif text-xl text-amber-100">Bande-son du RP</h3>
      <p className="mt-2 text-xs leading-relaxed text-white/60">Choisis une playlist publique d’OffRecords. Elle sera proposée à tous les lecteurs, sans démarrage automatique.</p>
      {soundtrackError && <p role="alert" className="mt-3 text-xs text-rose-200">{soundtrackError}</p>}
      <label htmlFor="scene-soundtrack" className="mt-4 block text-sm text-amber-100">Playlist</label>
      <select id="scene-soundtrack" value={soundtrackChoiceId} onChange={e => setSoundtrackChoiceId(e.target.value)} className="mt-2 w-full rounded-lg border border-amber-200/25 bg-[#392d44] px-3 py-3 text-sm text-white">
        <option value="">Aucune bande-son</option>
        {soundtrackChoices.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
      </select>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={soundtrackSaving} onClick={() => setSoundtrackEditorOpen(false)} className="rounded-lg border border-white/20 px-4 py-2 text-sm">Annuler</button>
        <button type="button" disabled={soundtrackSaving} onClick={saveSoundtrack} className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-[#261c32] disabled:opacity-50">{soundtrackSaving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </div>
  </div>
)}

      {/* 🔧 Ajustements ciblés tablette paysage (1024–1279px) */}


<style jsx global>{`
  .rp-posts .rp-body {
    color: #f3e8d7;
    line-height: 1.85;
    overflow-wrap: anywhere;
  }

  .rp-posts .rp-body a {
    color: #f4c978;
    text-decoration: underline;
  }

  .rp-posts .rp-body blockquote {
    border-left: 3px solid #d6ae70;
    padding-left: 1rem;
    color: #e2d3c5;
  }

  .rp-preview {
    color: #f4e7d2;
    line-height: 1.85;
    overflow-wrap: anywhere;
  }

  .rp-preview a {
    color: #f4c978;
    text-decoration: underline;
  }

  .rp-preview blockquote {
    border-left: 3px solid #d6ae70;
    padding-left: 1rem;
    color: #e2d3c5;
  }

  .rp-preview ul, .rp-posts .rp-body ul { list-style: disc; padding-left: 1.5em; }
  .rp-preview ol, .rp-posts .rp-body ol { list-style: decimal; padding-left: 1.5em; }
  /* Les images en bloc ignorent le text-align du BBCode. */
  .rp-preview [style*="text-align"] img,
  .rp-posts .rp-body [style*="text-align"] img {
    display: inline-block;
    vertical-align: middle;
  }

  .rp-preview img,
  .rp-preview iframe {
    max-width: 100%;
    border-radius: 10px;
  }

  .rp-posts .rp-body img,
  .rp-posts .video-embed {
    max-width: 100%;
  }

  .rp-posts .video-embed iframe {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    border: 0;
    border-radius: 10px;
  }
`}</style>

    </main>
  )
}

/* ----------------- composants utilitaires ----------------- */

function SceneWriter({ draftKey, theme, themeControls, activeTopic, dialogueColor, onSubmitPost, initialText = '', onCancelEdit }) {
  const editing = Boolean(onCancelEdit)
  const { draft, save: setRaw } = useRpDraft(draftKey, initialText)
  const raw = draft.value
  const words = useMemo(() => countWords(raw), [raw])
  const [expanded, setExpanded] = useState(false)
  const [size, setSize] = useState(19)
  const [music, setMusic] = useState(false)
  const [musicLoaded, setMusicLoaded] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [preview, setPreview] = useState(null)
  const textareaRef = useRef(null)
  const writerRef = useRef(null)
  const previewRef = useRef(null)
  const [imageTarget, setImageTarget] = useState(null)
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
    if (publishing || !raw.trim()) return
    setPublishing(true)
    try {
      if (await onSubmitPost(raw)) {
        setRaw('')
        if (!editing && expanded && writerRef.current) resize(false)
      }
    } finally { setPublishing(false) }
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
        <div className={expanded ? styles.tools : 'relative z-20 rounded-lg border border-white/10 bg-white/10 backdrop-blur-md'}>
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
          onChange={event => setRaw(event.target.value)} placeholder="Écris ton post en BBCode…"
          style={expanded ? { fontSize: size } : undefined}
          className={expanded ? styles.page : 'w-full lg:min-h-[120px] rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white placeholder-white/60 outline-none focus:ring-2 focus:ring-amber-300/60'} />
      </div>
      <footer className={expanded ? styles.footer : 'mt-3 flex flex-wrap items-center gap-2'}>
        <span className="text-sm tabular-nums">{words} mot{words > 1 ? 's' : ''}</span>
        <span data-error={!!draft.error} className={draft.error ? 'text-xs font-medium text-red-500' : 'text-xs opacity-75'} role="status">{draft.error || draft.status}</span>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {editing && <button type="button" disabled={publishing} onClick={discardEdit}
            className="rounded-lg px-3 py-2 text-sm disabled:opacity-50">Annuler</button>}
          <button type="button" disabled={!raw.trim() || publishing}
            onClick={() => {
              setPreview(DOMPurify.sanitize(bbcodeToHtml(raw), {
                ALLOWED_TAGS, ALLOWED_ATTR, ADD_TAGS: ['iframe'],
                ADD_ATTR: ['allow','allowfullscreen','frameborder','referrerpolicy','loading']
              }))
              previewRef.current.showModal()
            }}
            className="rounded-lg border border-current/20 px-3 py-2 text-sm disabled:opacity-50">Prévisualiser</button>
          <button type="button" onClick={submit} disabled={!raw.trim() || publishing}
            className={expanded ? styles.publish : 'rounded-lg bg-amber-300 px-3 py-2 font-medium text-slate-900 hover:bg-amber-200 disabled:opacity-50'}>
            {editing ? (publishing ? 'Enregistrement…' : 'Enregistrer') : (publishing ? 'Publication…' : 'Publier')}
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
            <button type="button" aria-label="Réduire le texte" disabled={size <= 15} onClick={() => setSize(size - 2)}>A−</button>
            <button type="button" aria-label="Agrandir le texte" disabled={size >= 29} onClick={() => setSize(size + 2)}>A+</button>
            <button type="button" aria-expanded={music} onClick={() => { setMusicLoaded(true); setMusic(!music) }}>♫ Playlists</button>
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
      <div className="rp-preview prose prose-invert max-w-none px-5 py-4" dangerouslySetInnerHTML={{ __html: preview || '' }} />
    </dialog>
  </>
}

function TopicParticipants({ topicId }) {
  const [list, setList] = useState([])
  useEffect(() => {
    let ok = true
    const run = async () => {
      try {
        const { data: posts, error } = await supabase
          .from('rp_posts')
          .select('author_character_id')
          .eq('topic_id', topicId)
        if (error) throw error
        if (!posts?.length) { if (ok) setList([]); return }

        const charIds = Array.from(new Set(posts.map(p => p.author_character_id).filter(Boolean)))
        const charMap = new Map()
        if (charIds.length) {
          const { data: chars } = await supabase
            .from('characters').select('id, name, avatar_url').in('id', charIds)
          for (const c of (chars || [])) {
            charMap.set(String(c.id), { key: `char:${c.id}`, label: c.name, avatar: c.avatar_url || null })
          }
        }

        const merged = []
        const seen = new Set()
        for (const p of posts) {
          const item = charMap.get(String(p.author_character_id))
            || { key: 'missing', label: 'Missing', avatar: null }
          if (!seen.has(item.key)) { merged.push(item); seen.add(item.key) }
        }

        if (ok) setList(merged)
      } catch {
        if (ok) setList([])
      }
    }
    run()
    return () => { ok = false }
  }, [topicId])

  return (
    <div className="flex items-center gap-2">
      {list.map(x => (
        <div key={x.key} className="flex items-center gap-2 text-white/80 text-xs">
          <div className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-white/20 bg-white/10">
            {x.avatar
              ? <img src={x.avatar} alt="" className="w-full h-full object-cover" />
              : <div className="grid place-items-center w-full h-full text-white/70 text-[10px]">
                  {(x.label?.[0] || '?').toUpperCase()}
                </div>}
          </div>
          <span className="truncate max-w-[120px]">{x.label}</span>
        </div>
      ))}
    </div>
  )
}

function PostHeader({ authorCharacterId, createdAt, onAvatarClick }) {
  const [display, setDisplay] = useState(null)
  useEffect(() => {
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
  }, [authorCharacterId])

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

function PostAsBadge({ characterId }) {
  const [ch, setCh] = useState(null)
  useEffect(() => {
    let ok = true
    const run = async () => {
      const { data } = await supabase
        .from('characters')
        .select('name, avatar_url')
        .eq('id', characterId)
        .maybeSingle()
      if (ok) setCh(data || null)
    }
    if (characterId) run()
    return () => { ok = false }
  }, [characterId])

  if (!ch) return null
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-2 py-1">
      <span className="inline-block w-6 h-6 rounded-full overflow-hidden ring-1 ring-white/15">
        {ch.avatar_url
          ? <img src={ch.avatar_url} alt="" className="w-full h-full object-cover" />
          : <span className="grid place-items-center w-full h-full text-[10px] text-white/70">{(ch.name?.[0]||'?').toUpperCase()}</span>}
      </span>
      <span className="text-white/80 text-xs">{ch.name}</span>
    </span>
  )
}

function EditorToolbar({
  onBold,
  onItalic,
  onUnderline,
  onStrike,
  onQuote,
  onCode,
  onUL,
  onOL,
  onCenter,
  onLeft,
  onRight,
  onH2,
  onHR,
  onSize,
  onLink,
  onImage,
  onPickColor,
  onYouTube,
  onVimeo,
  dialogueColor,
  onDialogue,
  onNpcDialogue,
}) {
  const Btn = ({ children, onClick, title }) => (
    <button type="button" title={title} aria-label={title} onClick={onClick}
      className="rounded-md bg-white/10 border border-white/15 text-white text-xs px-2 py-1 hover:bg-white/15">
      {children}
    </button>
  )
  const Sep = () => <span className="inline-block w-px h-4 bg-white/20 mx-1" />
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Btn onClick={onBold} title="Gras">B</Btn>
      <Btn onClick={onItalic} title="Italique"><i>I</i></Btn>
      <Btn onClick={onUnderline} title="Souligner"><u>U</u></Btn>
      <Btn onClick={onStrike} title="Barrer"><s>S</s></Btn>
      <Sep/>
      <Btn onClick={onQuote} title="Insérer une citation">Quote</Btn>
      <Btn onClick={onCode} title="Afficher du code">Code</Btn>
      <Sep/>
      <Btn onClick={onUL} title="Liste à puces (non numérotée)">UL</Btn>
      <Btn onClick={onOL} title="Liste numérotée">OL</Btn>
      <Sep/>
      <Btn onClick={onCenter} title="Centrer le texte">Ctr</Btn>
      <Btn onClick={onRight} title="Aligner à droite">→</Btn>
      <Btn onClick={onH2} title="Insérer un titre de niveau 2">H2</Btn>
      <Btn onClick={onHR} title="Insérer une ligne de séparation">HR</Btn>
      <Sep/>
      <Btn onClick={onSize} title="Taille du texte">Size</Btn>
      <Btn onClick={onLink} title="Insérer un lien">Lien</Btn>
      <Btn onClick={onImage} title="Insérer une image et choisir ses dimensions et sa forme">Img</Btn>
      <Btn onClick={onYouTube} title="Insérer une vidéo YouTube">YT</Btn>
      <Btn onClick={onPickColor} title="Choisir la couleur du texte">Couleur</Btn>
<Btn onClick={onLeft} title="Aligner à gauche">←</Btn>
      <Btn onClick={onVimeo} title="Insérer une vidéo Vimeo">Vimeo</Btn>
      {dialogueColor && (
        <Btn onClick={onDialogue} title={`Dialogue du personnage (${dialogueColor})`}>
          <span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 rounded-full border border-white/40"
            style={{ backgroundColor: dialogueColor }} />
          Dialogue
        </Btn>
      )}
      <Btn onClick={onNpcDialogue} title="Insérer un dialogue en gras"><strong>Dialogue PNJ</strong></Btn>
    </div>
  )
}

function ProfileModal({ viewer, onClose }) {
  if (!viewer) return null
  const { type, data } = viewer
  const stop = (e) => e.stopPropagation()

  if (type === 'user') {
    const name = data?.pseudo?.trim() || 'Joueur'
    return (
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
        <div className="w-[min(96vw,720px)] rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-xl p-6 text-white" onClick={stop}>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full overflow-hidden ring-1 ring-white/20 bg-white/10">
              {data?.avatar_url
                ? <img src={data.avatar_url} alt="" className="w-full h-full object-cover" />
                : <div className="grid place-items-center w-full h-full text-white/80 text-xl">{name[0]}</div>}
            </div>
            <div>
              <div className="text-xl font-semibold">{name}</div>
              
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <button onClick={onClose} className="rounded-md border border-white/20 bg-white/10 px-3 py-1.5 hover:bg-white/15">Fermer</button>
          </div>
        </div>
      </div>
    )
  }

  // type === 'char'
  const c = data || {}
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="w-[min(96vw,980px)] rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-xl p-6 sm:p-8 text-white max-h-[90vh] overflow-y-auto" onClick={stop}>
        {/* Header identité */}
        <div className="flex items-center gap-5 pb-5 border-b border-white/10">
          <div className="relative w-[120px] h-[120px] rounded-2xl overflow-hidden ring-2 ring-white/20 border border-white/10 bg-white/5">
            {c.avatar_url
              ? <img src={c.avatar_url} alt="" className="w-full h-full object-cover" />
              : <div className="grid place-items-center w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 text-white/85 text-3xl">
                  {(c.name?.[0] || '?').toUpperCase()}
                </div>}
          </div>
          <div className="min-w-0">
            <h3 className="text-2xl sm:text-3xl font-semibold leading-tight truncate">{c.name}</h3>
            <p className="text-xs text-white/60">
              {c.orientation?.trim() ? `Orientation : ${c.orientation} · ` : ''}Joueur : {c.ownerName || '—'}
            </p>
            <div className="mt-1 text-xs text-white/70 space-x-3">
              {c.age ? <span>Âge : {c.age}</span> : null}
              {c.occupation ? <span>Occupation : {c.occupation}</span> : null}
            </div>
          </div>
        </div>

        {/* Colonne traits + relations + bio */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-4">
              <Bipolar leftLabel="Introverti" rightLabel="Extraverti" value={c.traits?.intro_extro} />
              <Bipolar leftLabel="Égoïste" rightLabel="Altruiste" value={c.traits?.egoiste_altruiste} />
              <Bipolar leftLabel="Prudent" rightLabel="Téméraire" value={c.traits?.prudent_temer} />
              <Bipolar leftLabel="Réfléchi" rightLabel="Impulsif" value={c.traits?.reflechi_impulsif} />
              <Bipolar leftLabel="Obéissant" rightLabel="Rebelle" value={c.traits?.obeissant_rebelle} />
            </div>
            <div className="space-y-4">
              <Bipolar leftLabel="Méthodique" rightLabel="Chaotique" value={c.traits?.methodique_chaotique} />
              <Bipolar leftLabel="Idéaliste" rightLabel="Cynique" value={c.traits?.idealiste_cynique} />
              <Bipolar leftLabel="Résilient" rightLabel="Vulnérable" value={c.traits?.resil_vulnerable} />
              <Bipolar leftLabel="Loyal" rightLabel="Opportuniste" value={c.traits?.loyal_opportuniste} />
              <Bipolar leftLabel="Créatif" rightLabel="Pragmatique" value={c.traits?.creatif_pragmatique} />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <h4 className="text-sm font-semibold mb-2">Relations</h4>
            <RelationsList relations={c.character_relationships} />
          </div>
        </div>

        <section className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-sm font-semibold text-white/80">Description</div>
          {c.bio ? (
            <p className="whitespace-pre-wrap text-white/90">{c.bio}</p>
          ) : (
            <div className="text-white/60 text-sm">Aucune bio.</div>
          )}
        </section>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 hover:bg-white/15">Fermer</button>
        </div>
      </div>
    </div>
  )
}

function RelationsList({ relations }) {
  if (!relations || relations.length === 0) {
    return <p className="text-white/60 text-sm">Aucune relation connue.</p>;
  }
  return (
    <ul className="space-y-2">
      {relations.map((rel) => (
        <li key={rel.id} className="flex items-center gap-2 text-sm">
          {rel.other?.avatar_url ? (
            <img src={rel.other.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
          ) : (
            <div className="w-6 h-6 rounded-full bg-white/10 grid place-items-center text-[10px]">?</div>
          )}
          <span className="truncate">{rel.other?.name || rel.other_character_id}</span>
          <span className="text-white/50">·</span>
          <span className="text-white/70">{relationLabel(rel.type)}</span>
        </li>
      ))}
    </ul>
  );
}

function relationLabel(type) {
  const map = {
    love_interest: "Love interest",
    ami: "Ami",
    ennemi: "Ennemi",
    indifferent: "Indifférent",
    nemesis: "Némésis",
    inconnu: "Inconnu",
  };
  return map[type] || type;
}


