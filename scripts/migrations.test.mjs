import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

test('applied migration ledger has stable, unique versions and intact SQL',()=>{
  const ledger=JSON.parse(readFileSync('database/ledger.json','utf8'))
  const files=new Set()
  let previous=''
  for(const entry of ledger){
    assert.match(entry.version,/^\d{14}$/)
    assert.ok(entry.version>previous,entry.name)
    previous=entry.version
    assert.match(entry.file,/^[a-z0-9_]+\.sql$/)
    assert.ok(!files.has(entry.file),entry.file)
    files.add(entry.file)
    const sql=readFileSync('database/migrations/'+entry.file,'utf8').trim().replaceAll('\r\n','\n')
    assert.equal(createHash('sha256').update(sql).digest('hex'),entry.sha256,entry.file)
  }
  assert.ok(files.size>=7)
})

test('SQL checks run inside disposable transactions',()=>{
  for (const name of ['account_handle_login','profile_permissions','inbox','media']) {
    const sql=readFileSync('database/tests/'+name+'.sql','utf8').trim()
    assert.match(sql,/^begin;/i)
    assert.match(sql,/rollback;$/i)
    assert.doesNotMatch(sql,/^\s*commit;/im)
  }
})
