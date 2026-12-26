'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { supabase } from '@/lib/supabaseClient'
const MemberWiki = dynamic(() => import('./MemberWiki'))
export default function WikiSwitch({ children }) {
  const [member, setMember] = useState(false)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => setMember(Boolean(session?.user)))
    return () => data.subscription.unsubscribe()
  }, [])
  return member ? <MemberWiki /> : children
}
