'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { PAGE, messageQuery } from '@/lib/chatWindow.mjs'

export default function useChatSync({
  userId, generation, openId, loaded, rows, syncedThrough, loadConversations, merge,
  markRead, setChatError, nearBottom,
}) {
  useEffect(() => {
    if (!userId) return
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
    const channel=supabase.channel('always-inbox-'+userId)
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
  },[userId,generation,openId,loaded,rows,syncedThrough,loadConversations,merge,markRead,setChatError,nearBottom])


}
