'use client'
import { useEffect, useState } from 'react'
import {useSearchParams} from 'next/navigation'
import dynamic from 'next/dynamic'
import { supabase } from '@/lib/supabaseClient'
const MemberWiki = dynamic(() => import('./MemberWiki'))
export default function WikiSwitch({ children }) {
  const search=useSearchParams()
  const [member, setMember] = useState(false)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => setMember(Boolean(session?.user)||search.get('view')==='forum'))
    return () => data.subscription.unsubscribe()
  }, [search])
  return member ? <MemberWiki /> : children
}
