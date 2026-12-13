import test from 'node:test'
import assert from 'node:assert/strict'
let route
globalThis.Deno={env:{get:key=>key==='SUPABASE_URL'?'https://example.invalid':key},serve:fn=>{route=fn}}
await import('../supabase/functions/always-handle-login/index.ts')
const request = () => new Request('https://example.invalid',{method:'POST',headers:{origin:'https://always-rp.vercel.app','content-type':'application/json'},body:JSON.stringify({handle:'Player',password:'test-only'})})
test('only session tokens leave the successful server flow',async()=>{
  globalThis.fetch=async (url,options)=>{
    if(url.endsWith('always_login_lookup')) {
      assert.deepEqual(JSON.parse(options.body),{p_handle:'Player'})
      return Response.json('player@example.org')
    }
    assert.equal(options.headers.apikey,'SUPABASE_ANON_KEY')
    return Response.json({user:{email:'player@example.org'},access_token:'a',refresh_token:'r'})
  }
  assert.deepEqual(await (await route(request())).json(),{access_token:'a',refresh_token:'r'})
})
test('unknown handle and wrong password have the same response',async()=>{
  for(const address of [null,'player@example.org']){
    globalThis.fetch=async url=>url.endsWith('always_login_lookup')?Response.json(address):new Response(null,{status:400})
    const response=await route(request())
    assert.equal(response.status,401)
    assert.deepEqual(await response.json(),{error:'login_failed'})
  }
})