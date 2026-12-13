// No character creation, selection or profile upsert in account flows.
export const callback = 'https://always-rp.vercel.app/'
export const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
export const validHandle = value => value.length >= 2 && value.length <= 64 && !value.includes('@')

export function authMessage(error) {
  const status = error?.context?.status || error?.status
  if (status === 429 || error?.code === 'over_email_send_rate_limit') return 'Trop de demandes. Réessaie un peu plus tard.'
  if (error?.code === 'email_not_confirmed') return 'Confirme ton adresse email avant de te connecter.'
  if (error?.code === 'same_password') return 'Choisis un mot de passe différent du précédent.'
  if (error?.code === 'weak_password') return 'Choisis un mot de passe plus robuste.'
  if (error?.code === 'invalid_credentials' || status === 401) return 'Identifiant ou mot de passe incorrect. Tu peux aussi utiliser ton email.'
  if (error?.code === 'user_already_exists') return 'Si tu as déjà un compte, connecte-toi ou utilise « Mot de passe oublié ».'
  return 'Impossible de terminer cette action. Vérifie ta connexion et réessaie.'
}

export async function connect(client, identifier, password) {
  const id = identifier.trim()
  if (id.includes('@')) {
    return client.auth.signInWithPassword({email:id.toLowerCase(),password})
  }
  const {data,error} = await client.functions.invoke('always-handle-login', {body:{handle:id,password}})
  if (error) return {error}
  if (!data?.access_token || !data?.refresh_token) return {error:{code:'invalid_credentials'}}
  return client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token})
}

export async function register(client, address, password, pseudo) {
  const {data,error} = await client.auth.signUp({
    email:address.trim().toLowerCase(), password,
    options:{emailRedirectTo:callback, data:pseudo ? {pseudo:pseudo.trim()} : {}}
  })
  if (error) return {error}
  return {path:data?.session ? '/dashboard' : '/verification-email'}
}

export async function reset(client, userId, password) {
  const {data,error} = await client.auth.getUser()
  if (error || !userId || data.user?.id !== userId) return {expired:true}
  return client.auth.updateUser({password})
}
