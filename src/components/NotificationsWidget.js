
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { reviewEvent } from './CardReview'
import OwlDelivery from './OwlDelivery'
import styles from './OwlDelivery.module.css'
import { supabase } from '@/lib/supabaseClient'

// Date de dernière lecture du flux d'activité
async function getLastSeen(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('last_activity_read_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error

  return data?.last_activity_read_at || '1970-01-01T00:00:00Z'
}

// Invitations en attente pour tous les personnages du compte
async function getPendingInvitations(userId) {
  const { data: invitations, error } = await supabase
    .from('rp_invitations')
    .select(
      'id,topic_id,invited_character_id,invited_by,created_at,status'
    )
    .eq('invited_user_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) throw error
  if (!invitations?.length) return []

  const topicIds = [...new Set(invitations.map(i => i.topic_id))]
  const characterIds = [
    ...new Set(invitations.map(i => i.invited_character_id))
  ]

  const [topicsR, charactersR] = await Promise.all([
    supabase
      .from('rp_topics')
      .select('id,title,location_id')
      .in('id', topicIds),

    supabase
      .from('characters')
      .select('id,name,avatar_url')
      .in('id', characterIds),
  ])

  if (topicsR.error) throw topicsR.error
  if (charactersR.error) throw charactersR.error

  const topics = topicsR.data || []
  const characters = charactersR.data || []

  const locationIds = [
    ...new Set(topics.map(t => t.location_id).filter(Boolean))
  ]

  let locations = []
  let zones = []

  if (locationIds.length) {
    const { data, error: locError } = await supabase
      .from('rp_locations')
      .select('id,name,zone_id')
      .in('id', locationIds)

    if (locError) throw locError
    locations = data || []

    const zoneIds = [
      ...new Set(locations.map(l => l.zone_id).filter(Boolean))
    ]

    if (zoneIds.length) {
      const { data: zData, error: zoneError } = await supabase
        .from('rp_zones')
        .select('id,name')
        .in('id', zoneIds)

      if (zoneError) throw zoneError
      zones = zData || []
    }
  }

  const topicsMap = new Map(topics.map(t => [t.id, t]))
  const charactersMap = new Map(characters.map(c => [c.id, c]))
  const locationsMap = new Map(locations.map(l => [l.id, l]))
  const zonesMap = new Map(zones.map(z => [z.id, z]))

  return invitations.map(invitation => {
    const topic = topicsMap.get(invitation.topic_id)
    const character = charactersMap.get(
      invitation.invited_character_id
    )
    const location = locationsMap.get(topic?.location_id)
    const zone = zonesMap.get(location?.zone_id)

    return {
      ...invitation,
      topicTitle: topic?.title || 'RP sans titre',
      characterName: character?.name || 'Personnage invité',
      characterAvatar: character?.avatar_url || null,
      placeLabel: [zone?.name, location?.name]
        .filter(Boolean)
        .join(' · ') || 'Lieu non renseigné',
    }
  })
}

export default function NotificationsWidget({ menu = false, onOpen, returnFocusRef }) {
  const triggerRef = useRef(null)
  const dialogRef = useRef(null)
  const closeButtonRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Flux d'activité existant
  const [items, setItems] = useState([])
  const [lastSeenAt, setLastSeenAt] = useState(null)

  // Nouvelles invitations
  const [invitations, setInvitations] = useState([])
  const [busyId, setBusyId] = useState(null)
  const [acceptedTopic, setAcceptedTopic] = useState(null)

  const [err, setErr] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)

  const [wikiQueue,setWikiQueue] = useState({count:0, titles:[]})
  const [canReview,setCanReview] = useState(false)
  useEffect(() => {
    let active = true
    async function check() {
      const {data:{session}} = await supabase.auth.getSession()
      if (!session) return
      const {data} = await supabase.from('profiles').select('is_admin').eq('user_id',session.user.id).maybeSingle()
      if (active) setCanReview(data?.is_admin === true)
    }
    void check()
    return () => {active = false}
  }, [])
  useEffect(() => {
    if (!canReview) return
    let token = 0
    async function refresh() {
      if (document.hidden) return
      const current = ++token
      const {data,count,error} = await supabase.from('cards').select('title',{count:'exact'})
        .eq('status','pending').order('submitted_at').limit(3)
      if (!error && current === token) setWikiQueue({count:count || 0,titles:data.map(c=>c.title)})
    }
    void refresh()
    const timer = setInterval(refresh,45000)
    window.addEventListener(reviewEvent,refresh)
    document.addEventListener('visibilitychange',refresh)
    return () => {
      token++
      clearInterval(timer)
      window.removeEventListener(reviewEvent,refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  }, [canReview,open])

  // Compteur : activités récentes + invitations en attente
  const fetchUnreadCount = useCallback(async () => {
    try {
      const { data: { session } } =
        await supabase.auth.getSession()

      if (!session) {
        setUnreadCount(0)
        return
      }

      const {data,error} = await supabase.rpc('always_notification_count')
      if (error) throw error
      setUnreadCount(Number(data || 0))
    } catch (error) {
      console.error('Compteur notifications :', error)
    }
  }, [])

  // Charger le contenu du panneau
  const load = useCallback(async () => {
    setLoading(true)
    setErr('')

    const { data: { session } } =
      await supabase.auth.getSession()

    if (!session) {
      setLoading(false)
      return
    }

    const errors = []
    let activitiesCount = 0
    let invitationsCount = 0

    try {
      const since = await getLastSeen(session.user.id)
      setLastSeenAt(since)

      const { data, error } = await supabase
        .from('v_activity_stream')
        .select('*')
        .gt('created_at', since)
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) throw error

      setItems(data || [])
      activitiesCount = data?.length || 0
   } catch (error) {
  // La vue d'activité n'existe pas encore dans cette base.
  // Ne pas empêcher le fonctionnement des invitations RP.
  if (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    error.message?.includes('v_activity_stream')
  ) {
    setItems([])
  } else {
    errors.push('Activités : ' + error.message)
  }
}

    try {
      const pending = await getPendingInvitations(session.user.id)
      setInvitations(pending)
      invitationsCount = pending.length
    } catch (error) {
      errors.push('Invitations : ' + error.message)
    }

    setUnreadCount(activitiesCount + invitationsCount)

    if (errors.length) {
      setErr(errors.join(' | '))
    }

    setLoading(false)
  }, [])

  // Ouverture du panneau
  useEffect(() => {
    if (open) {
      void load()
    }
  }, [open, load])

  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    closeButtonRef.current?.focus()
  }, [open])

  const close = () => {
    dialogRef.current?.close()
    setOpen(false)
    const focusTarget = returnFocusRef ?? triggerRef
    focusTarget.current?.focus()
  }

  // Vérification périodique des nouveautés
  useEffect(() => {
    let running = false
    const refresh = async () => {
      if (document.hidden || running) return
      running = true
      try { await fetchUnreadCount() } finally { running = false }
    }
    void refresh()
    const id = setInterval(refresh,45000)
    document.addEventListener('visibilitychange',refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange',refresh)
    }
  }, [fetchUnreadCount])

  // Accepter ou refuser une invitation
  const respondToInvitation = async (invitation, status) => {
    if (busyId) return

    setBusyId(invitation.id)
    setErr('')
    setAcceptedTopic(null)

    try {
      const { data: { session } } =
        await supabase.auth.getSession()

      if (!session) {
        throw new Error('Session expirée.')
      }

      const { data, error } = await supabase
        .from('rp_invitations')
        .update({ status })
        .eq('id', invitation.id)
        .eq('invited_user_id', session.user.id)
        .eq('status', 'pending')
        .select('id')

      if (error) throw error

      if (!data?.length) {
        throw new Error(
          "Cette invitation n'est plus en attente."
        )
      }

      setInvitations(current =>
        current.filter(i => i.id !== invitation.id)
      )

      setUnreadCount(current => Math.max(0, current - 1))

      if (status === 'accepted') {
        setAcceptedTopic({
          id: invitation.topic_id,
          title: invitation.topicTitle,
        })
      }
    } catch (error) {
      setErr(error.message || 'Impossible de répondre.')
    } finally {
      setBusyId(null)
    }
  }

  // Marquer le flux d'activité comme lu.
  // Les invitations en attente restent visibles.
  const markAllRead = async () => {
    setErr('')

    const { data: { session } } =
      await supabase.auth.getSession()

    if (!session) return

    const now = new Date().toISOString()

    const { error } = await supabase
      .from('profiles')
      .update({ last_activity_read_at: now })
      .eq('user_id', session.user.id)

    if (error) {
      setErr(error.message)
      return
    }

    setItems([])
    setLastSeenAt(now)
    setUnreadCount(invitations.length)
  }

  // Rendu des anciennes notifications
  const line = n => {
    const date = new Date(n.created_at).toLocaleString('fr-FR')

    if (n.type === 'rp_post') {
      return (
        <div className="flex flex-col">
          <span>
            <strong>{n.actor_name || 'Un personnage'}</strong>
            {' '}a posté dans{' '}
            <Link href={n.href || '/rp'} onNavigate={close} className="underline">
              {n.context_title}
            </Link>
          </span>
          <span className="text-xs opacity-70">{date}</span>
        </div>
      )
    }

    if (n.type === 'message') {
      return (
        <div className="flex flex-col">
          <span>
            <strong>{n.actor_name || 'Un personnage'}</strong>
            {' '}a écrit dans{' '}
            <Link href={n.href || '/messages'} onNavigate={close} className="underline">
              {n.context_title}
            </Link>
          </span>
          <span className="text-xs opacity-70">{date}</span>
        </div>
      )
    }

    if (n.type === 'wiki_card') {
      return (
        <div className="flex flex-col">
          <span>
            <strong>{n.actor_name || 'Un personnage'}</strong>
            {' '}a ajouté{' '}
            <strong>{n.context_title}</strong> dans le lore{' '}
            <Link href={n.href || '/wiki'} onNavigate={close} className="underline">
              (ouvrir)
            </Link>
          </span>
          <span className="text-xs opacity-70">{date}</span>
        </div>
      )
    }

    if (n.type === 'new_character') {
      return (
        <div className="flex flex-col">
          <span>
            <strong>{n.actor_name || 'Un personnage'}</strong>
            {' '}vient de rejoindre le monde magique —{' '}
            <Link href={n.href || '/members'} onNavigate={close} className="underline">
              voir les membres
            </Link>
          </span>
          <span className="text-xs opacity-70">{date}</span>
        </div>
      )
    }

    return (
      <div className="flex flex-col">
        <span>
          {n.context_title || n.type} —{' '}
          <Link href={n.href || '/dashboard'} onNavigate={close} className="underline">
            ouvrir
          </Link>
        </span>
        <span className="text-xs opacity-70">{date}</span>
      </div>
    )
  }

  const total = unreadCount + wikiQueue.count
  const hasNew = total > 0
  const displayCount =
    total > 99 ? '99+' : String(total)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen(true)
          onOpen?.()
        }}
        className={menu
          ? 'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-amber-50 hover:bg-white/10'
          : 'relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-amber-200/25 bg-white/10 text-amber-100 transition hover:bg-white/15'}
        title={menu ? undefined : 'Notifications'}
        aria-label={
          `Ouvrir les notifications${
            hasNew ? ` (${displayCount})` : ''
          }`
        }
      >
        {menu ? 'Notifications' : (
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21a2 2 0 0 0 4 0" />
          </svg>
        )}

        {hasNew && (
          <span aria-hidden="true" className={`inline-flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-semibold text-white ${
            menu ? 'ml-2' : 'absolute -right-1 -top-1'
          }`}>
            {displayCount}
          </span>
        )}
      </button>

      {/* Fenêtre des notifications */}
      {open && createPortal(
        <dialog
          ref={dialogRef}
          aria-label="Notifications"
          onKeyDownCapture={event => {
            if (event.key !== 'Escape') event.currentTarget.dataset.instant = 'true'
          }}
          className={`${styles.dialog} m-auto max-h-none w-[calc(100%_-_1.5rem)] max-w-[820px] overflow-visible bg-transparent p-0 backdrop:bg-black/65 backdrop:backdrop-blur-sm sm:w-[calc(100%_-_2.5rem)]`}
          onClick={event => {
            if (event.target === event.currentTarget) close()
          }}
          onCancel={event => {
            event.preventDefault()
            close()
          }}
        >
          <OwlDelivery />
          <div className={`${styles.panel} flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-amber-200/20 bg-[#1d1728]/95 text-amber-50 shadow-2xl`}>
            {/* En-tête */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/15 p-4 sm:p-6">
              <h3 className="font-serif text-xl text-amber-100">
                Notifications
              </h3>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={loading || !items.length}
                  className="rounded-lg border border-amber-200/20 bg-white/10 px-3 py-2 text-xs hover:bg-white/15 disabled:opacity-40 sm:text-sm"
                >
                  Tout marquer comme lu
                </button>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={close}
                  className="rounded-lg border border-amber-200/20 bg-white/10 px-3 py-2 text-xs hover:bg-white/15 sm:text-sm"
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* Contenu scrollable */}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">

              {err && (
                <div className="rounded-lg border border-red-300/25 bg-red-950/30 p-3 text-sm text-red-200">
                  {err}
                </div>
              )}

              {loading ? (
                <p className="text-sm text-white/65">
                  Chargement des notifications…
                </p>
              ) : (
                <>
                  {wikiQueue.count > 0 && <section className="rounded-xl border border-amber-200/30 bg-amber-200/5 p-4">
                    <h4 className="font-serif text-lg text-amber-200">Wiki · À valider ({wikiQueue.count})</h4>
                    <ul className="my-2 list-inside list-disc break-words text-sm">
                      {wikiQueue.titles.map((title,i)=><li key={i}>{title}</li>)}
                    </ul>
                    <Link href="/admin" onNavigate={close} className="text-sm text-amber-100 underline">Examiner les propositions</Link>
                  </section>}
                  {/* Invitations RP */}
                  {invitations.length > 0 && (
                    <section>
                      <h4 className="mb-3 font-serif text-lg text-amber-200">
                        Invitations RP en attente
                        {' '}({invitations.length})
                      </h4>

                      <div className="space-y-3">
                        {invitations.map(invitation => (
                          <article
                            key={invitation.id}
                            className="rounded-xl border border-amber-300/25 bg-amber-300/[0.07] p-4"
                          >
                            <div className="flex items-start gap-3">
                              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-amber-200/30 bg-white/10">
                                {invitation.characterAvatar ? (
                                  <img
                                    src={invitation.characterAvatar}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="grid h-full w-full place-items-center font-serif text-xl">
                                    {invitation.characterName[0]}
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <h5 className="font-serif text-lg text-amber-50">
                                  {invitation.topicTitle}
                                </h5>

                                <p className="mt-1 text-xs text-amber-200/75">
                                  {invitation.placeLabel}
                                </p>

                                <p className="mt-2 text-sm text-white/85">
                                  <strong>
                                    {invitation.characterName}
                                  </strong>
                                  {' '}est invité à rejoindre ce RP.
                                </p>

                                <p className="mt-1 text-xs text-white/45">
                                  {new Date(
                                    invitation.created_at
                                  ).toLocaleString('fr-FR')}
                                </p>
                              </div>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() =>
                                  respondToInvitation(
                                    invitation,
                                    'accepted'
                                  )
                                }
                                className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-[#241b22] hover:bg-amber-200 disabled:opacity-50"
                              >
                                {busyId === invitation.id
                                  ? 'Enregistrement…'
                                  : 'Accepter'}
                              </button>

                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() =>
                                  respondToInvitation(
                                    invitation,
                                    'declined'
                                  )
                                }
                                className="rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm hover:bg-white/15 disabled:opacity-50"
                              >
                                Refuser
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Confirmation après acceptation */}
                  {acceptedTopic && (
                    <div className="rounded-xl border border-amber-200/30 bg-white/10 p-4">
                      <p className="text-sm text-amber-100">
                        Invitation acceptée !
                      </p>

                      <Link
                        href={`/rp/scene?topic=${encodeURIComponent(
                          acceptedTopic.id
                        )}`}
                        onNavigate={close}
                        className="mt-2 inline-block text-sm font-semibold text-amber-300 underline"
                      >
                        Ouvrir « {acceptedTopic.title} » →
                      </Link>
                    </div>
                  )}

                  {/* Flux d'activité déjà existant */}
                  {items.length > 0 && (
                    <section>
                      <h4 className="mb-3 font-serif text-lg text-amber-200">
                        Dernières activités
                      </h4>

                      <ul className="divide-y divide-amber-200/10">
                        {items.map(n => (
                          <li
                            key={`${n.type}-${n.item_id}-${n.created_at}`}
                            className="py-3 text-sm"
                          >
                            {line(n)}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {!wikiQueue.count && !items.length &&
                    !invitations.length &&
                    !acceptedTopic &&
                    !err && (
                      <p className="py-10 text-center text-sm text-white/60">
                        Aucune nouvelle notification.
                      </p>
                    )}

                 
{lastSeenAt && (
  <p className="border-t border-white/10 pt-3 text-xs text-white/40">
    Dernière lecture du flux d&apos;activité :{' '}
    {new Date(lastSeenAt).toLocaleString('fr-FR')}
  </p>
)}

                </>
              )}
            </div>
          </div>
        </dialog>,
        document.body
      )}
    </>
  )
}

