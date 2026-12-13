import test from 'node:test'
import assert from 'node:assert/strict'
import { connect, register, reset, validHandle, validEmail } from '../src/lib/account.mjs'

test('email and handle both restore the account without touching character data', async () => {
  const account = {id:'owner', characters:['one','two'], active:'two'}
  const client = {
    from(){ assert.fail('Unexpected database write or lookup') },
    auth:{
      signInWithPassword: async input => {
        assert.equal(input.email,'player@example.org')
        return {data:{user:account}}
      },
      setSession: async pair => {
        assert.deepEqual(pair,{access_token:'access',refresh_token:'refresh'})
        return {data:{user:account}}
      }
    },
    functions:{invoke:async (name,{body}) => {
      assert.equal(name,'always-handle-login')
      assert.equal(body.handle,'Player')
      return {data:{access_token:'access',refresh_token:'refresh'}}
    }}
  }
  for(const name of [' Player@Example.org ',' Player ']){
    const response=await connect(client,name,'test-only')
    assert.equal(response.data.user.active,'two')
    assert.deepEqual(response.data.user.characters,['one','two'])
  }
})
test('confirmation required and immediate session have different destinations',async()=>{
  for(const session of [null,{}]){
    const client={auth:{signUp:async ({options})=>{
      assert.deepEqual(options.data,{pseudo:'Player'})
      return {data:{session}}
    }}}
    assert.equal((await register(client,'a@example.org','test-only','Player')).path,session?'/dashboard':'/verification-email')
  }
})
test('recovery cannot change a different signed-in account',async()=>{
  let calls=0
  const client={auth:{getUser:async()=>({data:{user:{id:'A'}}}),updateUser:async data=>{
    calls++
    assert.deepEqual(Object.keys(data),['password'])
    return {error:null}
  }}}
  assert.equal((await reset(client,'B','test-only')).expired,true)
  assert.equal(calls,0)
  assert.equal((await reset(client,'A','test-only')).error,null)
  assert.equal(calls,1)
})
test('invalid handle and malformed email are refused',()=>{
  assert.equal(validHandle('a@b'),false)
  assert.equal(validEmail('a@b'),false)
})
test('failed handle login never installs a session',async()=>{
  const client={functions:{invoke:async()=>({error:{status:401}})}}
  assert.equal((await connect(client,'Player','test-only')).error.status,401)
})
