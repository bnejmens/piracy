import test from 'node:test'
import assert from 'node:assert/strict'
import { afterLogin, pageOf, postPath, sharedNumber } from '../src/lib/postLinks.mjs'

test('only a numeric post destination survives login', () => {
  assert.equal(afterLogin('?post=22894'),postPath(22894))
  assert.equal(postPath(3),'/rp/scene?post=3')
  for (const value of ['', '0', '-1', '1.5', '12%2F3', 'https://other.invalid', '9007199254740992']) {
    assert.equal(sharedNumber('?post='+value),null)
    assert.equal(afterLogin('?post='+value),'/dashboard')
  }
})

test('links resolve by visible position including ties across page boundaries', async () => {
  const target = {id:'p',topic_id:'t',created_at:'2026-12-26T12:00:00+00:00'}
  for (const [count, expected] of [[0,1],[19,1],[20,2],[39,2],[40,3]]) {
    const db = {
      from(table) {assert.equal(table,'rp_posts');return this},
      select(_,opts) {assert.deepEqual(opts,{head:true,count:'exact'});return this},
      eq(key,id) {assert.deepEqual([key,id],['topic_id','t']);return this},
      or(filter) {
        assert.equal(filter,`created_at.lt.${target.created_at},and(created_at.eq.${target.created_at},id.lt.p)`)
        return {count}
      }
    }
    assert.equal(await pageOf(db,target,20), expected)
  }
})
