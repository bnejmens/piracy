// src/lib/supabaseClient.js
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Capture the return type before the SDK removes the URL fragment.
const fragment = () => typeof window === 'undefined' ? '' : window.location.hash.slice(1)
export const recoveryReturn = new URLSearchParams(fragment()).get('type') === 'recovery'
export const invalidReturn = new URLSearchParams(fragment()).has('error') ||
  (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('error'))

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true, // Session conservée entre les visites (localStorage)
    autoRefreshToken: true, // Renouvellement automatique des jetons
    detectSessionInUrl: true, // Liens de confirmation / récupération de compte
  },
})

let recoveryId = null
if (typeof window !== 'undefined' && recoveryReturn) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recoveryId = session?.user?.id || null
    if (event === 'SIGNED_OUT') recoveryId = null
  })
}
export const recoveryUser = () => recoveryId
