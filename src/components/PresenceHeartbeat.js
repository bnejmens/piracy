'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'

// Active sur toutes les pages : un joueur qui lit un RP reste considéré présent.
export default function PresenceHeartbeat() {


  useEffect(() => {
    let cancelled = false
    let userId = null
    let lastPing = 0

    async function heartbeat() {
      if (cancelled || document.visibilityState !== 'visible' || !userId) return
      const now = Date.now()
      const key = 'always-presence:'+userId
      try { lastPing = Math.max(lastPing,Number(localStorage.getItem(key)) || 0) } catch {}
      if (now >= lastPing && now - lastPing < 45000) return
      try { localStorage.setItem(key,String(now)) } catch {}
      lastPing = now
      const { error } = await supabase.from('profiles')
        .update({ last_seen_at: new Date(now).toISOString() })
        .eq('user_id', userId)
      if (error) console.warn('[Présence] Mise à jour impossible :', error.message)
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user?.id || null
      if (next !== userId) lastPing = 0
      userId = next
      if (userId) setTimeout(()=>void heartbeat(),0)
    })

    // getSession complète l'écoute d'authentification en cas de session déjà chargée.
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return
      userId = data.session?.user?.id || null
      if (userId) void heartbeat()
    })

    const interval = window.setInterval(() => void heartbeat(), 60000)
    const onVisible = () => { if (document.visibilityState === 'visible') void heartbeat() }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      subscription.unsubscribe()
    }
  }, [])

  return null
}
