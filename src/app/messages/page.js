// src/app/messages/page.js
'use client'

import { useCallback, useLayoutEffect, useEffect, useMemo, useState, useRef } from 'react'
import { PAGE, messageQuery, mergeMessages } from '@/lib/chatWindow.mjs'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { supabase } from '../../lib/supabaseClient'
import SiteTopbar, { CHARACTER_EVENT } from '@/components/SiteTopbar'

const MessageEmojiPicker = dynamic(() => import('@/components/MessageEmojiPicker'), {
  ssr: false,
  loading: () => <p role="status" className="p-3 text-sm text-white/70">Chargement des émojis…</p>,
})

function messageSides(messages, preferredRightId) {
  let previousSender = null
  let right = true
  let preferredSide
  const sides = messages.map(message => {
    if (!message.sender_character_id) return null

    const sender = String(message.sender_character_id)
    if (previousSender !== null && previousSender !== sender) right = !right
    previousSender = sender
    if (sender === preferredRightId && preferredSide === undefined) preferredSide = right
    return right
  })

  // Orient the exchange around the active character's first turn, when present.
  return preferredSide === false ? sides.map(side => side === null ? null : !side) : sides
}

export default function MessagesPage() {
  const router = useRouter()

  // Auth & profil
  const [session, setSession] = useState(null)
  const [me, setMe] = useState(null)
  const [myChars, setMyChars] = useState([])

  // Données
  const [contacts, setContacts] = useState([])
  const [convos, setConvos] = useState([])
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])

  // UI / états
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [screen, setScreen] = useState('conversations')
  const [search, setSearch] = useState('')
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [caps, setCaps] = useState(false)
  const inputRef = useRef(null)

  // Perso “parlant”
  const [currentSpeakerId, setCurrentSpeakerId] = useState(null)

  // Index auxiliaires
  const [lastMsgByConv, setLastMsgByConv] = useState({})
  const [participantsByConv, setParticipantsByConv] = useState({})
  const [charCache, setCharCache] = useState({})

  // Modales
  const [newConvOpen, setNewConvOpen] = useState(false)
  const [newConvTitle, setNewConvTitle] = useState('')
  const [newConvTargets, setNewConvTargets] = useState([])
  const [newConvPrivate, setNewConvPrivate] = useState(false)

  const [contactModal, setContactModal] = useState({
    open: false, contact: null, convs: [], loading: false
  })

  // Utils
  const endRef = useRef(null)
  const closeComposerTools = () => {
    setEmojiOpen(false)
    setKeyboardOpen(false)
  }
  const short = (s, n = 48) => (s?.length > n ? s.slice(0, n) + '…' : s || '')

  /* ==================== BOOT ==================== */
  useEffect(() => {
    const run = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) { router.push('/auth'); return }
        setSession(session)

        const { data: myProfile, error: eMe } = await supabase
          .from('profiles')
          .select('user_id,pseudo,avatar_url,active_character_id')
          .eq('user_id', session.user.id)
          .maybeSingle()
        if (eMe) throw eMe
        setMe(myProfile)

        const { data: list, error: eC } = await supabase
          .from('v_contacts')
          .select('id, name, avatar_url, user_id, is_character')
          .order('name', { ascending: true })
        if (eC) throw eC
        setContacts(list || [])

        const { data: mineChars, error: eChars } = await supabase
          .from('characters')
          .select('id, name, avatar_url, user_id, is_active')
          .eq('user_id', session.user.id)

          .eq('is_archived', false)
          .order('created_at', { ascending: true })
        if (eChars) throw eChars
        setMyChars(mineChars || [])

        const speaker = mineChars.find(ch=>ch.is_active)?.id || mineChars.find(ch=>ch.id===myProfile?.active_character_id)?.id || mineChars[0]?.id || null
        speakerRef.current = speaker
        setCurrentSpeakerId(speaker)
        await loadConversations()
      } catch (e) {
        setError(e.message || String(e))
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [router])

  useEffect(() => {
    const onCharacterChanged = event => {
      const { characterId, character } = event.detail || {}
      if (!characterId) return
      setEditing(null)
      setCurrentSpeakerId(characterId)
      if (character?.id === characterId) {
        setMyChars(current => [{ ...character, user_id: session?.user?.id }, ...current.filter(item => item.id !== characterId)])
      }
    }
    window.addEventListener(CHARACTER_EVENT, onCharacterChanged)
    return () => window.removeEventListener(CHARACTER_EVENT, onCharacterChanged)
  }, [session?.user?.id])

  /* ==================== LOADERS ==================== */
  const [moreConvs, setMoreConvs] = useState(false)
  const inboxLimit = useRef(50)
  const inboxVersion = useRef(0)
  const speakerRef = useRef(null)
  const [pendingHistory, setPendingHistory] = useState(false)
  const [older, setOlder] = useState(false)
  const [chatError, setChatError] = useState('')
  const [newBelow, setNewBelow] = useState(false)
  const [away, setAway] = useState(false)
  const pane = useRef(null)
  const anchor = useRef(null)
  const openId = useRef(null)
  const generation = useRef(0)
  const historyLock = useRef(false)
  const loaded = useRef(false)
  const rows = useRef([])
  const syncedThrough = useRef(null)
  const seen = useRef('')
  const drafts = useRef(new Map())
  const draftKey = screen==='chat' && activeConv ? activeConv.id+':'+currentSpeakerId : null
  useLayoutEffect(() => {
    setInput(drafts.current.get(draftKey) || '')
    setEditing(null)
  }, [draftKey])
  const previousDraft = useRef(null)
  useLayoutEffect(() => {
    if (draftKey && previousDraft.current === draftKey) drafts.current.set(draftKey,input)
    previousDraft.current = draftKey
  }, [input,draftKey])
  const nearBottom = () => {
    const el = pane.current
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 72
  }

  const loadConversations = useCallback(async () => {
    const version = ++inboxVersion.current
    const limit = inboxLimit.current
    const {data,error} = await supabase.rpc('always_inbox', {
      p_character:speakerRef.current, p_limit:limit,
    })
    if (version !== inboxVersion.current) return
    if (error) throw error
    const items = (data || []).slice(0,limit)
    setMoreConvs(data.length > limit)
    setConvos(items)
    setParticipantsByConv(Object.fromEntries(items.map(c=>[c.id,c.participants])))
    setLastMsgByConv(Object.fromEntries(items.filter(c=>c.last_id).map(c=>[
      c.id,{id:c.last_id,content:c.preview || '',created_at:c.last_message_at}
    ])))
  }, [])

  const markRead = useCallback(async () => {
    const character = speakerRef.current
    const last = rows.current.at(-1)
    if (!character || !last || document.hidden || !nearBottom() || openId.current !== last.conversation_id) return
    const key = character + ':' + last.id
    if (seen.current === key) return
    seen.current = key
    const {error} = await supabase.rpc('always_seen',{p_character:character,p_message:last.id})
    if (error) { if (seen.current === key) seen.current = ''; return }
    if (seen.current === key && speakerRef.current === character) {
      setConvos(all=>all.map(c=>c.id===last.conversation_id && c.last_id===last.id ? {...c,unread:0} : c))
    }
  }, [])

  const jumpDown = useCallback(() => {
    const el = pane.current
    if (!el || !openId.current) return
    el.scrollTop = el.scrollHeight
    setNewBelow(false)
    setAway(false)
    void markRead()
  }, [markRead])

  const merge = useCallback((incoming, follow=false) => {
    if (!openId.current || !incoming.length) return
    const before = rows.current.at(-1)
    const updated = mergeMessages(rows.current,incoming,openId.current)
    rows.current = updated
    setMessages(updated)
    if (follow) requestAnimationFrame(jumpDown)
    else if (before && updated.at(-1)?.id !== before.id) setNewBelow(true)
  }, [jumpDown])

  useLayoutEffect(() => {
    const a = anchor.current
    if (a && pane.current) {
      const row = pane.current.querySelector('[data-mid="'+a.id+'"]')
      if (row) pane.current.scrollTop += row.getBoundingClientRect().top - a.top
      anchor.current = null
    }
  }, [messages])

  const loadOlder = async () => {
    if (historyLock.current || !older || !openId.current || !rows.current.length) return
    const token = generation.current
    historyLock.current = true
    setPendingHistory(true)
    setChatError('')
    try {
      const {data,error} = await messageQuery(supabase,openId.current,rows.current[0])
      if (generation.current !== token) return
      if (error) throw error
      const first = pane.current?.querySelector('[data-mid]')
      if (first && data.length) anchor.current = {id:first.dataset.mid,top:first.getBoundingClientRect().top}
      setOlder(data.length>PAGE)
      merge(data.slice(0,PAGE))
    } catch {
      if (token===generation.current) setChatError('Historique indisponible. Réessaie.')
    } finally {
      if (token===generation.current) { historyLock.current=false; setPendingHistory(false) }
    }
  }

  useEffect(() => {
    if (!currentSpeakerId || currentSpeakerId === speakerRef.current) return
    speakerRef.current = currentSpeakerId
    seen.current = ''
    void loadConversations().then(markRead).catch(()=>setChatError('Actualisation impossible.'))
  }, [currentSpeakerId,loadConversations,markRead])

  useEffect(() => {
    if (screen==='chat') return
    generation.current++
    openId.current = null
    rows.current = []
    loaded.current = false
    setMessages([])
    setChatError('')
    if (screen==='conversations' && speakerRef.current) void loadConversations().catch(()=>setChatError('Actualisation impossible.'))
  }, [screen,loadConversations])

  useEffect(() => {
    if (!session?.user?.id) return
    let cancelled=false, running=false, again=false, timer, live=false
    async function refresh() {
      if (cancelled || document.hidden) return
      if (running) { again=true; return }
      running=true
      const token=generation.current
      const id=openId.current
      try {
        await loadConversations()
        if (!id && !cancelled) setChatError('')
        if (!id || !loaded.current || cancelled || token!==generation.current) return
        let cursor=syncedThrough.current
        let next=true
        while (next && !cancelled && token===generation.current) {
          const {data,error}=await messageQuery(supabase,id,cursor,true)
          if (cancelled || token!==generation.current) return
          if (error) throw error
          const batch=data.slice(0,PAGE)
          if (batch.length) merge(batch,nearBottom() && !document.hidden)
          if (batch.length) syncedThrough.current=batch.at(-1)
          next=data.length>PAGE
          cursor=batch.at(-1)
        }
        setChatError('')
        void markRead()
      } catch {
        if (!cancelled) setChatError('Synchronisation interrompue. Nouvelle tentative automatique.')
      } finally {
        running=false
        if (again) { again=false; schedule() }
      }
    }
    function schedule() {
      clearTimeout(timer)
      timer=setTimeout(refresh,250)
    }
    function receive({new:row,eventType}) {
      if (cancelled) return
      if (eventType==='UPDATE' && row.conversation_id===openId.current && loaded.current) {
        const exists=rows.current.some(m=>m.id===row.id)
        if (exists) merge([row])
      }
      schedule()
    }
    const channel=supabase.channel('always-inbox-'+session.user.id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},receive)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages'},receive)
      .subscribe(status=>{ live=status==='SUBSCRIBED'; if (live) schedule() })
    let tick=0
    const fallback=setInterval(()=>{ if (!live || ++tick%6===0) void refresh() },15000)
    document.addEventListener('visibilitychange',schedule)
    window.addEventListener('online',schedule)
    return ()=>{
      cancelled=true
      clearTimeout(timer)
      clearInterval(fallback)
      document.removeEventListener('visibilitychange',schedule)
      window.removeEventListener('online',schedule)
      void supabase.removeChannel(channel)
    }
  },[session?.user?.id,loadConversations,merge,markRead])


  // Précharger les persos manquants pour les DMs c:a_b
  useEffect(() => {
    const preload = async () => {
      try {
        const allCharIds = new Set()
        for (const c of convos) {
          // Charger aussi les personnages des conversations de groupe,
          // pas seulement ceux des messages directs.
          for (const participant of participantsByConv[c.id] || []) {
            if (participant.character_id) allCharIds.add(String(participant.character_id))
          }
          if (!c.is_group && c.direct_key?.startsWith('c:')) {
            const [a, b] = c.direct_key.slice(2).split('_')
            if (a) allCharIds.add(a)
            if (b) allCharIds.add(b)
          }
        }
        if (!allCharIds.size) return

        const known = new Set()
        for (const c of contacts) if (c.is_character) known.add(String(c.id))
        for (const ch of myChars) known.add(String(ch.id))
        for (const k of Object.keys(charCache)) known.add(String(k))

        const missing = Array.from(allCharIds).filter(id => !known.has(String(id)))
        if (!missing.length) return

        const { data, error } = await supabase
          .from('characters')
          .select('id, name, avatar_url, user_id')
          .in('id', missing)
        if (error) throw error

        if (data?.length) {
          setCharCache(prev => {
            const next = { ...prev }
            for (const ch of data) {
              next[String(ch.id)] = {
                id: ch.id,
                name: ch.name,
                avatar_url: ch.avatar_url || null,
                user_id: ch.user_id || null,
              }
            }
            return next
          })
        }
      } catch (e) {
        console.warn('preload chars error', e)
      }
    }
    preload()
  }, [convos, participantsByConv, contacts, myChars, charCache])

  /* ==================== OPENERS / SEND ==================== */
  const openConversation = async (conv) => {
    const token = ++generation.current
    openId.current = conv.id
    rows.current = []
    anchor.current = null
    seen.current = ''
    loaded.current = false
    historyLock.current = true
    setActiveConv(conv)
    setScreen('chat')
    closeComposerTools()
    setEditing(null)
    setEditError('')
    setChatError('')
    setOlder(false)
    setAway(false)
    setNewBelow(false)
    setMessages([])
    setPendingHistory(true)
    try {
      const {data,error} = await messageQuery(supabase,conv.id)
      if (token !== generation.current) return
      if (error) throw error
      setOlder(data.length>PAGE)
      syncedThrough.current=data[0] || null
      loaded.current=true
      merge(data.slice(0,PAGE),true)
    } catch {
      if (token===generation.current) setChatError('Conversation inaccessible. Ferme-la et réessaie.')
    } finally {
      if (token===generation.current) {
        historyLock.current=false
        setPendingHistory(false)
      }
    }
  }

  const ensureMyMembership = async (conversationId, myCharId) => {
    if (!session?.user?.id || !conversationId || !myCharId) {
      throw new Error('Sélectionne un personnage actif pour envoyer un message.')
    }
    const { data: memberships, error: lookupError } = await supabase
      .from('conversation_participants')
      .select('character_id')
      .eq('conversation_id', conversationId)
      .eq('user_id', session.user.id)
    if (lookupError) throw lookupError
    if (memberships.some(member => member.character_id === myCharId)) return
    if (memberships.length) {
      throw new Error('Sélectionne le personnage qui participe à cette conversation.')
    }

    const { data: conv, error: convError } = await supabase
      .from('conversations')
      .select('created_by')
      .eq('id', conversationId)
      .single()
    if (convError) throw convError
    const { error: insertError } = await supabase
      .from('conversation_participants')
      .insert({
        conversation_id: conversationId,
        user_id: session.user.id,
        role: conv.created_by === session.user.id ? 'owner' : 'member',
        character_id: myCharId,
      })
    if (insertError) throw insertError
  }

  const sendMessage = async () => {
    if (!loaded.current || !input.trim() || !session || !activeConv || sending) return
    setSending(true)
    try {
      await ensureMyMembership(activeConv.id, currentSpeakerId ?? null)
      const payload = {
        conversation_id: activeConv.id,
        sender_id: session.user.id,
        sender_character_id: currentSpeakerId ?? null,
        content: input.trim(),
      }
      const { data, error } = await supabase
        .from('messages')
        .insert(payload)
        .select('id, conversation_id, sender_id, sender_character_id, content, created_at, edited_at')
        .single()
      if (error) throw error

      if (drafts.current.get(draftKey) === input) drafts.current.delete(draftKey)
      if (openId.current === activeConv.id && speakerRef.current === currentSpeakerId) {
        setInput(value=>value===input ? '' : value)
        merge([data],true)
      }
      void loadConversations().catch(()=>setChatError('Message envoyé. Liste en attente de synchronisation.'))
    } catch (e) {
      alert(e?.message || String(e))
    } finally {
      setSending(false)
    }
  }

  /* ==================== INDEXES / HELPERS ==================== */
  const contactsByUser = useMemo(() => {
    const m = new Map()
    for (const c of contacts) {
      const cur = m.get(c.user_id)
      if (!cur || (c.is_character && !cur.is_character)) m.set(c.user_id, c)
    }
    return m
  }, [contacts])

  const charsById = useMemo(() => {
    const m = new Map()
    for (const c of contacts) {
      if (c.is_character) m.set(String(c.id), { id: c.id, name: c.name, avatar_url: c.avatar_url, user_id: c.user_id })
    }
    for (const ch of myChars) {
      m.set(String(ch.id), { id: ch.id, name: ch.name, avatar_url: ch.avatar_url || null, user_id: ch.user_id })
    }
    for (const [k, v] of Object.entries(charCache)) {
      if (!m.has(k)) m.set(String(k), v)
    }
    return m
  }, [contacts, myChars, charCache])

  const myCharIdSet = useMemo(
    () => new Set(myChars.map(ch => String(ch.id))),
    [myChars]
  )

  const displayContacts = useMemo(() => {
    const usersWithChar = new Set(contacts.filter(c => c.is_character).map(c => c.user_id))
    return contacts.filter(c => c.is_character || !usersWithChar.has(c.user_id))
  }, [contacts])

  const infoForConv = (conv) => {
    if (!conv) return { label: '' }
    if (conv.is_group) return { label: conv.title || 'Groupe' }
    const dk = conv.direct_key || ''
    if (dk.startsWith('c:')) {
      const [a, b] = dk.slice(2).split('_').map(String)
      const other = myCharIdSet.has(a) && !myCharIdSet.has(b) ? b
        : myCharIdSet.has(b) && !myCharIdSet.has(a) ? a
        : a
      const ch = charsById.get(other)
      return { label: ch?.name || 'Personnage' }
    }
    const [ua, ub] = dk.split('_')
    const myUid = session?.user?.id
    const otherUid = myUid === ua ? ub : ua
    const c = contactsByUser.get(otherUid)
    const label = c?.name || (me && me.user_id === otherUid
      ? (me.pseudo?.trim() || 'Moi')
      : 'Joueur')
    return { label }
  }

  
const isMine = (m) => {
  // Identifiant du personnage actuellement sélectionné
  const activeCharacterId = currentSpeakerId
    ? String(currentSpeakerId)
    : null

  // Identifiant du personnage ayant envoyé le message
  const messageCharacterId = m.sender_character_id
    ? String(m.sender_character_id)
    : null

  // Les bulles sont attribuées aux personnages,
  // indépendamment du compte utilisateur.
  if (activeCharacterId && messageCharacterId) {
    return activeCharacterId === messageCharacterId
  }

  // Si l'identifiant du personnage est absent,
  // ne pas attribuer automatiquement le message
  // au personnage actuel.
  return false
}


  /* ==================== MODALES: NOUVELLE CONVERSATION ==================== */
  const openNewConv = () => {
    setNewConvTitle('')
    setNewConvTargets([])
    setNewConvPrivate(false)
    setSearch('')
    setScreen('compose')
  }

  const toggleTarget = (charId) => {
    setNewConvTargets(prev =>
      prev.includes(charId)
        ? prev.filter(id => id !== charId)
        : [...prev, charId]
    )
  }


const createConversation = async () => {
  const title = newConvTitle.trim()

  if (!newConvTargets.length) {
    alert('Sélectionne au moins un personnage.')
    return
  }

  if (newConvTargets.length > 1 && !title) {
    alert('Ajoute un titre à la conversation de groupe.')
    return
  }

  if (!currentSpeakerId) {
    alert('Sélectionne un personnage actif.')
    return
  }

  try {
    // La création et les invitations sont gérées
    // ensemble par Supabase, avec les bons user_id
    // et character_id.
    const { data: conversationId, error } =
      await supabase.rpc('create_message_conversation', {
        p_sender_character_id: currentSpeakerId,
        p_target_character_ids: newConvTargets,
        p_title: title || null,
        p_is_private: newConvPrivate,
      })

    if (error) throw error

    setNewConvOpen(false)
    setNewConvTargets([])
    setNewConvTitle('')
    setNewConvPrivate(false)

    await loadConversations()

    // Ouvrir immédiatement la conversation créée.
    await openConversation({
      id: conversationId,
      title: title || 'Conversation',
      is_group: true,
      is_private: newConvPrivate,
      created_by: session.user.id,
    })

  } catch (e) {
    console.error('Création conversation :', e)
    alert(e?.message || 'Impossible de créer la conversation.')
  }
}

 
  /* ==================== MODALE CONTACT: CONVERSATIONS ==================== */
  const openContactConvs = async (contact) => {
    setContactModal({ open: true, contact, convs: [], loading: true })
    try {
      let q = supabase
        .from('conversation_participants')
        .select(`
          conversation_id,
          conversations!inner (
            id, is_group, direct_key, title, last_message_at
          )
        `)

      if (contact.is_character) q = q.eq('character_id', contact.id)
      else q = q.eq('user_id', contact.user_id)

      const { data, error } = await q
      if (error) throw error

      const convs = (data || []).map(r => r.conversations).filter(Boolean)
      setContactModal(prev => ({ ...prev, convs, loading: false }))
    } catch (e) {
      setContactModal(prev => ({ ...prev, loading: false }))
      alert(e.message || String(e))
    }
  }

  const closeContactModal = () => {
    setContactModal({ open: false, contact: null, convs: [], loading: false })
  }

  /* ==================== TÉLÉPHONE ==================== */
  const insertEmoji = emoji => {
    const field = inputRef.current
    const start = field?.selectionStart ?? input.length
    const end = field?.selectionEnd ?? start
    setInput(value => value.slice(0, start) + emoji + value.slice(end))
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(start + emoji.length, start + emoji.length))
  }

  const saveMessageEdit = async event => {
    event.preventDefault()
    const content = editing?.content.trim()
    const original = messages.find(message => message.id === editing?.id)
    if (!content || savingEdit || !original || !isMine(original) || original.sender_id !== session?.user?.id) return
    if (content === original.content) { setEditing(null); return }
    setSavingEdit(true)
    setEditError('')
    try {
      const { data, error } = await supabase.from('messages')
        .update({ content })
        .eq('id', original.id)
        .eq('sender_character_id', original.sender_character_id)
        .select('id, content, edited_at')
        .single()
      if (error) throw error
      if (openId.current === original.conversation_id) merge([{...original,...data}])
      setLastMsgByConv(current => current[original.conversation_id]?.id === data.id
        ? { ...current, [original.conversation_id]: { ...current[original.conversation_id], content: data.content } }
        : current)
      setEditing(current => current?.id === data.id ? null : current)
    } catch (error) {
      setEditError(error.message || 'Impossible de modifier ce message.')
    } finally {
      setSavingEdit(false)
    }
  }

  const pressKey = (key) => {
    if (key === 'shift') { setCaps(v => !v); return }
    if (key === 'backspace') { setInput(v => v.slice(0, -1)); return }
    if (key === 'enter') { setInput(v => v + '\n'); return }
    setInput(v => v + (key === 'space' ? ' ' : caps ? key.toUpperCase() : key))
    if (caps) setCaps(false)
  }
  const Avatar = ({ name, src, size = 'h-11 w-11' }) => (
    <div className={`${size} shrink-0 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/20 grid place-items-center text-white/80 font-semibold`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : (name?.[0] || '?').toUpperCase()}
    </div>
  )
  // Les portraits de conversation proviennent des participants réels,
  // indépendamment du titre de la discussion.
  const portraitsForConversation = (conv) => {
    const ids = new Set((participantsByConv[conv.id] || [])
      .map(participant => participant.character_id && String(participant.character_id))
      .filter(Boolean))

    // Certaines anciennes conversations directes n'ont qu'un participant enregistré.
    if (!conv.is_group && conv.direct_key?.startsWith('c:')) {
      conv.direct_key.slice(2).split('_').filter(Boolean).forEach(id => ids.add(String(id)))
    }

    const portraits = [...ids].map(id => charsById.get(id)).filter(Boolean)
    portraits.sort((a, b) =>
      Number(a.user_id === session?.user?.id) - Number(b.user_id === session?.user?.id))

    return portraits
  }

  const ConversationPortrait = ({ conv }) => {
    const portraits = portraitsForConversation(conv)
    const people = conv.is_group ? portraits : portraits.slice(0, 1)
    if (!people.length) {
      return (
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-amber-200/25 bg-amber-200/10 text-xl text-amber-200/70" aria-label="Conversation sans portrait">
          ✉
        </div>
      )
    }

    if (people.length === 1) {
      return <Avatar name={people[0].name} src={people[0].avatar_url} />
    }

    const positions = people.length === 2
      ? [{ left: 0, top: 7 }, { left: 17, top: 7 }]
      : [{ left: 0, top: 0 }, { left: 18, top: 0 }, { left: 9, top: 18 }]

    return (
      <div className="relative h-11 w-12 shrink-0" aria-label={`Participants : ${people.map(p => p.name).join(', ')}`} title={people.map(p => p.name).join(' · ')}>
        {people.slice(0, 3).map((person, i) => (
          <div key={person.id} className="absolute h-7 w-7 rounded-full ring-2 ring-slate-900" style={positions[i]}>
            <Avatar name={person.name} src={person.avatar_url} size="h-7 w-7" />
          </div>
        ))}
        {people.length > 3 && (
          <span className="absolute -bottom-1 -right-1 rounded-full border border-white/20 bg-slate-800 px-1 text-[9px] font-semibold text-amber-100">
            +{people.length - 3}
          </span>
        )}
      </div>
    )
  }

  const navButton = (label, target) => (
    <button type="button" onClick={() => { setScreen(target); closeComposerTools() }}
      className={`flex-1 py-3 text-xs sm:text-sm transition ${screen === target ? 'text-amber-300' : 'text-white/60 hover:text-white'}`}>
      {label}
    </button>
  )
  const bubbleSides = useMemo(
    () => messageSides(messages, currentSpeakerId ? String(currentSpeakerId) : null),
    [messages, currentSpeakerId],
  )

  if (loading) return <main className="min-h-svh bg-slate-950 p-6 text-white">Chargement…</main>
  if (error) return <main className="min-h-svh bg-slate-950 p-6 text-rose-300">Erreur : {error}</main>

  const activeInfo = activeConv ? infoForConv(activeConv) : null
  const activeCharacter = myChars.find(c => String(c.id) === String(currentSpeakerId)) || myChars[0] || null
  const otherParticipants = screen === 'chat' && activeConv
    ? portraitsForConversation(activeConv).filter(person => String(person.id) !== String(activeCharacter?.id))
    : []
  const filteredContacts = displayContacts.filter(c => c.is_character && c.user_id !== session?.user?.id && c.name?.toLowerCase().includes(search.toLowerCase()))
  const filteredConvos = convos.filter(c => (c.title || infoForConv(c).label).toLowerCase().includes(search.toLowerCase()))

  return (
    <main className="relative flex h-dvh min-h-0 flex-col overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 bg-cover bg-center opacity-45" style={{ backgroundImage: "url('/images/messages-lilac-bg.webp')" }} />
      <div className="absolute inset-0 bg-slate-950/35" />
      <SiteTopbar title="Messagerie" onOpenMessages={() => {
        setScreen('conversations')
        setSearch('')
        closeComposerTools()
      }} />
      <div className="relative flex min-h-0 flex-1 justify-center sm:p-4">
      <section className="relative z-10 flex min-h-0 w-full max-w-[490px] flex-col overflow-hidden border border-white/15 bg-slate-950/90 shadow-[0_20px_90px_rgba(0,0,0,.65)] backdrop-blur-xl sm:rounded-[32px] sm:border-[5px] sm:border-slate-700">
        <header className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-white/5 px-4 py-3">
          {screen === 'chat' ? (
            <button type="button" aria-label="Retour aux conversations" onClick={() => { setScreen('conversations'); closeComposerTools() }} className="rounded-full p-2 hover:bg-white/10">←</button>
          ) : <span className="text-lg text-amber-300">✦</span>}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <h2 className="min-w-0 truncate text-base font-semibold">{screen === 'chat' ? (activeInfo?.label || activeConv?.title || 'Discussion') : screen === 'compose' ? 'Nouveau message' : screen === 'contacts' ? 'Contacts' : 'Messagerie'}</h2>
              {otherParticipants.length > 0 && (
                <ul aria-label="Autres participants" tabIndex={otherParticipants.length > 3 ? 0 : undefined}
                  className="flex max-w-[44%] shrink-0 gap-1.5 overflow-x-auto overscroll-x-contain p-1">
                  {otherParticipants.map(person => (
                    <li key={person.id} title={person.name} className="shrink-0">
                      <span className="sr-only">{person.name}</span>
                      <div aria-hidden="true">
                        <Avatar name={person.name} src={person.avatar_url} size="h-7 w-7" />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {screen !== 'chat' && <p className="truncate text-[11px] text-white/50">{activeCharacter?.name?.trim() || 'Aucun personnage actif'}</p>}
          </div>
        </header>

        {(screen === 'conversations' || screen === 'contacts' || screen === 'compose') && (
          <div className="shrink-0 px-4 pt-4 pb-2">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…" className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm outline-none placeholder:text-white/40 focus:border-amber-300/50" />
          </div>
        )}

        <div ref={pane} style={{overflowAnchor:'none'}} onScroll={event=>{
          if (screen!=='chat' || !loaded.current) return
          const bottom=nearBottom()
          setAway(!bottom)
          if (bottom) { setNewBelow(false); void markRead() }
          if (event.currentTarget.scrollTop<65 && !bottom && older && !chatError) void loadOlder()
        }} className="min-h-0 max-h-full flex-1 overflow-y-auto overscroll-contain">
          {screen === 'conversations' && (
            <div className="p-3 space-y-1">
              <button type="button" onClick={openNewConv} className="mb-3 w-full rounded-xl bg-amber-300 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-200">+ Écrire un message</button>
              {filteredConvos.map(c => {
                const info = infoForConv(c)
                const last = lastMsgByConv[c.id]
                return <button key={c.id} type="button" onClick={() => openConversation(c)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-white/10">
                  <ConversationPortrait conv={c} />
                  {c.unread>0 && <span aria-label={c.unread+' non lus'} className="rounded-full bg-amber-300 px-2 py-1 text-xs text-slate-950">{c.unread}</span>}
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{c.is_private ? "🔒 " : ""}{c.title?.trim() || info.label || 'Conversation'}</div><div className="truncate text-xs text-white/50">{last ? short(last.content, 58) : 'Aucun message'}</div></div>
                  <span className="shrink-0 text-[10px] text-white/40">{last?.created_at ? new Date(last.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) : ''}</span>
                </button>
              })}
              {moreConvs && <button className="w-full p-3 text-sm text-amber-200" onClick={()=>{inboxLimit.current+=50; void loadConversations().catch(()=>setChatError('Chargement impossible.'))}}>Afficher plus de conversations</button>}
              {!filteredConvos.length && <p className="p-5 text-center text-sm text-white/50">Aucune conversation trouvée.</p>}
            </div>
          )}

          {screen === 'contacts' && <div className="min-h-0 space-y-1 p-3">
            {filteredContacts.map(c => <button type="button" key={c.id} onClick={() => { setNewConvTargets([c.id]); setNewConvTitle(''); setScreen('compose') }} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-white/10"><Avatar name={c.name} src={c.avatar_url} /><span className="min-w-0 flex-1 truncate text-sm">{c.name}</span><span className="text-amber-300">Écrire ›</span></button>)}
            {!filteredContacts.length && <p className="p-5 text-center text-sm text-white/50">Aucun contact.</p>}
          </div>}

          {screen === 'compose' && <div className="space-y-4 p-4">
            <p className="text-xs text-white/60">Sélectionne un ou plusieurs personnages. Plusieurs destinataires créent une conversation de groupe.</p>
            <label className="flex items-start gap-3 rounded-xl border border-white/15 bg-white/5 p-3 text-xs text-white/90"><input type="checkbox" checked={newConvPrivate} onChange={e => setNewConvPrivate(e.target.checked)} className="mt-0.5 accent-amber-300" /><span><strong>Conversation privée</strong><span className="mt-1 block text-white/60">Visible uniquement par les invités et les administrateurs. Par défaut, toutes les conversations restent publiques et participatives.</span></span></label>
            <div className="max-h-[38dvh] space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-white/10 p-1">{filteredContacts.map(c => <label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-xl p-2 hover:bg-white/10"><input type="checkbox" checked={newConvTargets.includes(c.id)} onChange={() => toggleTarget(c.id)} className="accent-amber-300" /><Avatar name={c.name} src={c.avatar_url} size="h-9 w-9" /><span className="text-sm">{c.name}</span></label>)}</div>
            <input value={newConvTitle} onChange={e => setNewConvTitle(e.target.value)} placeholder={newConvTargets.length > 1 ? 'Nom du groupe (obligatoire)' : 'Titre de la conversation (facultatif)'} className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm outline-none" />
            <button type="button" disabled={!newConvTargets.length} onClick={createConversation} className="w-full rounded-xl bg-amber-300 px-4 py-3 font-semibold text-slate-950 disabled:opacity-40">Créer la conversation</button>
          </div>}

          {screen === 'chat' && <div className="flex min-h-full min-w-0 flex-col justify-end gap-3 p-3 sm:p-4">
            {older && <button type="button" disabled={pendingHistory} onClick={loadOlder} className="mx-auto py-2 text-sm text-amber-200">Afficher les messages précédents</button>}
            {pendingHistory && !messages.length && <p role="status" className="text-center text-xs">Chargement…</p>}
            {!messages.length && !pendingHistory && !chatError && <p className="py-8 text-center text-sm text-white/50">Début de la conversation</p>}
            {messages.map((m, index) => {
              const right = bubbleSides[index] === true
              const mine = isMine(m)
              const sender = m.sender_character_id ? charsById.get(String(m.sender_character_id)) : null
              const missing = !m.sender_character_id
              const senderName = missing ? 'Missing' : sender?.name
              const editable = mine && m.sender_id === session?.user?.id
              const editingThis = editable && editing?.id === m.id
              const bubbleColor = missing ? 'bg-slate-600 text-white'
                : right ? (mine ? 'bg-sky-600/90 text-white' : 'bg-blue-700/90 text-white')
                : 'bg-amber-200 text-slate-950'
              return <div data-mid={m.id} key={m.id} className={`flex items-end gap-2 ${right ? 'flex-row-reverse' : ''}`}>
                {(!mine || !right) && <Avatar name={senderName} src={sender?.avatar_url} size="h-8 w-8" />}
                <div className="min-w-0 max-w-[80%]">
                  {editable && !editingThis && (
                    <button type="button" disabled={savingEdit}
                      onClick={() => { setEditing({ id: m.id, content: m.content }); setEditError('') }}
                      className={`block px-1 pb-0.5 text-[11px] text-sky-200/80 hover:underline ${right ? 'ml-auto' : ''}`}>Modifier</button>
                  )}
                <div className={`rounded-2xl px-3 py-2 shadow ${right ? 'rounded-br-sm' : 'rounded-bl-sm'} ${bubbleColor}`}>
                  {senderName && <div className={`mb-1 text-[10px] font-semibold ${missing ? 'text-slate-200' : right ? 'text-sky-100' : 'text-amber-900'}`}>{senderName}</div>}
                  {editingThis ? (
                    <form onSubmit={saveMessageEdit} className="space-y-2">
                      <textarea autoFocus aria-label="Modifier le message" value={editing.content}
                        onChange={event => setEditing({ id: m.id, content: event.target.value })}
                        className="block min-h-20 w-full min-w-0 resize-y rounded-lg bg-black/25 p-2 text-sm outline-amber-200" />
                      <div className="flex flex-wrap justify-end gap-3 text-xs">
                        <button type="button" disabled={savingEdit} onClick={() => setEditing(null)}>Annuler</button>
                        <button type="submit" disabled={savingEdit || !editing.content.trim()} className="font-semibold disabled:opacity-50">Enregistrer</button>
                      </div>
                      {editError && <p role="alert" className="text-xs text-rose-100">{editError}</p>}
                    </form>
                  ) : <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>}
                  <div className={`mt-1 text-right text-[10px] ${right || missing ? 'text-white/60' : 'text-slate-700/60'}`}>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.edited_at && ' · Modifié'}</div>
                </div>
                </div>
              </div>
            })}
            <div ref={endRef} />
          </div>}
        </div>

        {chatError && <p role="status" className="p-2 text-center text-xs text-amber-200">{chatError}</p>}
        {screen==='chat' && (away || newBelow) && <button onClick={jumpDown} className="shrink-0 bg-sky-900 py-2 text-sm text-white">{newBelow ? 'Nouveaux messages ↓' : 'Dernier message ↓'}</button>}
        {screen === 'chat' && <div className="shrink-0 border-t border-white/10 bg-slate-900/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-3">
          <form onSubmit={e => { e.preventDefault(); sendMessage() }} className="flex items-end gap-2">
            <textarea ref={inputRef} rows={1} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendMessage() } }} placeholder="Écrire un message…" className="max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-white/15 bg-white/10 px-3 py-3 text-sm outline-none placeholder:text-white/40" />
            <button type="button" onClick={() => { setKeyboardOpen(v => !v); setEmojiOpen(false) }} aria-label="Afficher ou masquer le clavier visuel" className="rounded-xl border border-white/15 px-3 py-3 text-sm hover:bg-white/10">⌨</button>
            <button type="button" onClick={() => { inputRef.current?.blur(); setEmojiOpen(open => !open); setKeyboardOpen(false) }}
              aria-label="Émojis" aria-expanded={emojiOpen} aria-controls="message-emojis"
              className="rounded-xl border border-white/15 px-2.5 py-3 text-sm hover:bg-white/10">☺</button>
            <button type="submit" disabled={sending || !loaded.current || !input.trim()} className="rounded-xl bg-amber-300 px-3 py-3 text-sm font-semibold text-slate-950 disabled:opacity-40">➤</button>
          </form>
          {emojiOpen && (
            <div id="message-emojis" aria-label="Banque d’émojis" className="mt-2 min-w-0 rounded-xl border border-white/10 bg-slate-800">
              <MessageEmojiPicker onSelect={insertEmoji} />
            </div>
          )}
          {keyboardOpen && <div className="mt-3 max-h-[32dvh] space-y-1.5 overflow-y-auto select-none" onMouseDown={e => e.preventDefault()}>
            {['1234567890', 'azertyuiop', 'qsdfghjklm', 'wxcvbn'].map((row, i) => <div key={i} className="flex justify-center gap-1">{Array.from(row).map(k => <button key={k} type="button" onClick={() => pressKey(k)} className="h-10 min-w-0 flex-1 rounded-md bg-slate-700 text-sm font-medium active:bg-amber-400 active:text-slate-950">{caps ? k.toUpperCase() : k}</button>)}</div>)}
            <div className="flex gap-1"><button type="button" onClick={() => pressKey('.')} className="rounded-md bg-slate-700 px-2 py-2 text-xs">.</button><button type="button" onClick={() => pressKey(',')} className="rounded-md bg-slate-700 px-2 py-2 text-xs">,</button><button type="button" onClick={() => pressKey('shift')} className="rounded-md bg-slate-700 px-3 py-2 text-xs">⇧</button><button type="button" onClick={() => pressKey('space')} className="flex-1 rounded-md bg-slate-700 py-2 text-xs">Espace</button><button type="button" onClick={() => pressKey('backspace')} className="rounded-md bg-slate-700 px-3 py-2 text-xs">⌫</button><button type="button" onClick={() => pressKey('enter')} className="rounded-md bg-slate-700 px-3 py-2 text-xs">↵</button></div>
          </div>}
        </div>}

        <nav aria-label="Navigation messagerie" className="flex shrink-0 border-t border-white/10 bg-black/40">
          {navButton('Conversations', 'conversations')}
          {navButton('Contacts', 'contacts')}
          {navButton('Nouveau +', 'compose')}
        </nav>
      </section>
      </div>
    </main>
  )
}

