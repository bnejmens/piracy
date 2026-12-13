import test from 'node:test'
import assert from 'node:assert/strict'
import {PAGE,messageQuery,compareMessages,mergeMessages} from '../src/lib/chatWindow.mjs'

const history=Array.from({length:1203},(_,n)=>({
  id:String(n).padStart(6,'0'),conversation_id:'A',content:String(n),
  created_at:'2026-01-01T10:00:00.'+String(Math.floor(n/3)).padStart(6,'0')+'+00:00'
}))

function fake() {
  let asc, orders=[],cursor
  const query={
    from(t){assert.equal(t,'messages');return this},
    select(){return this},
    eq(k,v){assert.deepEqual([k,v],['conversation_id','A']);return this},
    or(s){cursor=s;return this},
    order(k,o){orders.push(k);asc=o.ascending;return this},
    limit(n){
      assert.deepEqual(orders,['created_at','id'])
      assert.equal(n,PAGE+1)
      let start=0,end=history.length
      if(cursor){
        const id=Number(cursor.split('.').at(-1).slice(0,-1))
        const op=asc?'gt':'lt'
        const row=history[id]
        assert.equal(cursor,'created_at.'+op+'.'+row.created_at+',and(created_at.eq.'+row.created_at+',id.'+op+'.'+row.id+')')
        if(asc)start=id+1
        else end=id
      }
      const result=history.slice(start,end)
      return (asc?result:result.reverse()).slice(0,n)
    }
  }
  return query
}
test('opens at newest 50 and recovers all 1203 messages even across timestamp ties',()=>{
  let all=[],batch
  do {
    batch=messageQuery(fake(),'A',all[0])
    all=mergeMessages(all,batch.slice(0,PAGE),'A')
    if(all.length===PAGE)assert.deepEqual(all,history.slice(-PAGE))
  }while(batch.length>PAGE)
  assert.deepEqual(all,history)
})
test('reconnect catches up over multiple windows',()=>{
  let all=history.slice(0,7), batch
  do {
    batch=messageQuery(fake(),'A',all.at(-1),true)
    all=mergeMessages(all,batch.slice(0,PAGE),'A')
  }while(batch.length>PAGE)
  assert.deepEqual(all,history)
})
test('late response for another conversation is ignored',()=>{
  assert.deepEqual(mergeMessages([],history,'B'),[])
})
test('send and realtime echo deduplicate, old responses cannot undo an edit',()=>{
  const edited={...history[0],edited_at:'2026-01-02T00:00:00Z',content:'edit'}
  assert.deepEqual(mergeMessages([history[0]],[edited,history[0]],'A'),[edited])
})
test('microseconds take precedence over UUID',()=>{
  assert.ok(compareMessages({...history[0],id:'z'},history[3])<0)
})
