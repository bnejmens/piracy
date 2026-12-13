// Resolve the account handle inside Supabase. Never log credentials or forward admin responses.
const base = Deno.env.get('SUPABASE_URL')!
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const anon = Deno.env.get('SUPABASE_ANON_KEY')!
const allowed = new Set(['https://always-rp.vercel.app', 'https://piracy-seven.vercel.app'])

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || ''
  if (origin && !allowed.has(origin)) return new Response(null, {status:403})
  const headers = {
    'Access-Control-Allow-Origin': origin || 'https://always-rp.vercel.app',
    'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Cache-Control':'no-store', 'Vary':'Origin'
  }
  if (req.method === 'OPTIONS') return new Response(null, {status:204, headers})
  const fail = (status = 401) => Response.json({error:'login_failed'}, {status, headers})
  if (req.method !== 'POST' || !req.headers.get('content-type')?.includes('application/json')) return fail(400)
  const start = Date.now()
  const denied = async () => {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 900 - (Date.now()-start))))
    return fail()
  }
  if (Number(req.headers.get('content-length')) > 8192) return fail(400)
  const input = await req.json().catch(() => null)
  if (typeof input?.handle !== 'string' || typeof input.password !== 'string' ||
      input.handle.length > 64 || input.password.length > 2048 || !input.password) return fail(400)
  try {
    const lookup = await fetch(base+'/rest/v1/rpc/always_login_lookup', {
      method:'POST', headers:{apikey:service, Authorization:'Bearer '+service,'Content-Type':'application/json'},
      body:JSON.stringify({p_handle:input.handle}),signal:AbortSignal.timeout(6000)
    })
    if (!lookup.ok) return fail(503)
    const email = await lookup.json()
    if (!email || typeof email !== 'string') return denied()
    const auth = await fetch(base+'/auth/v1/token?grant_type=password', {
      method:'POST', headers:{apikey:anon,'Content-Type':'application/json'},
      body:JSON.stringify({email,password:input.password}),signal:AbortSignal.timeout(10000)
    })
    if (!auth.ok) return denied()
    const {access_token,refresh_token} = await auth.json()
    if (!access_token || !refresh_token) return denied()
    return Response.json({access_token,refresh_token}, {headers})
  } catch { return fail(503) }
})
