import test from 'node:test'
import assert from 'node:assert/strict'
import { activeCharacter, activateCharacter, characterDraftKey } from '../src/lib/characters.mjs'
import { messageSides } from '../src/lib/messageSides.mjs'
import { countWords } from '../src/app/rp/scene/words.mjs'
import { bbcodeToHtml } from '../src/app/rp/scene/bbcode.mjs'
import { imageCode, imageUrl } from '../src/app/rp/scene/imageMarkup.mjs'
import { inspectImage, storePortrait } from '../src/lib/media.mjs'

test('two characters share a login and keep distinct drafts and the active flag',()=>{
  const roster=[{id:'one'},{id:'two',is_active:true}]
  assert.equal(activeCharacter(roster,'one').id,'two')
  assert.equal(activeCharacter(roster).id,'two')
  assert.equal(characterDraftKey('owner','one','rp'),'always:rp:draft:owner:one:rp')
  assert.notEqual(characterDraftKey('owner','one','rp'),characterDraftKey('owner','two','rp'))
  assert.equal(characterDraftKey('owner',null,'rp'),null)
})
test('archived characters are never selected by default',()=>{
  assert.equal(activeCharacter([{id:'old',is_active:true,is_archived:true}],'old'),null)
  assert.equal(activeCharacter([{id:'one'},{id:'two'}],'two').id,'two')
})
test('dashboard and toolbar share the atomic character switch',async()=>{
  const calls=[]
  await activateCharacter({rpc:(...args)=>calls.push(args)},'two')
  assert.deepEqual(calls,[['activate_my_character',{p_character_id:'two'}]])
})
test('speaker alternation, consecutive posts and missing characters',()=>{
  const messages=['x','x','y',null,'x'].map(sender_character_id=>({sender_character_id}))
  assert.deepEqual(messageSides(messages,'y'),[false,false,true,null,false])
})
test('French word count ignores video, images and formatting',()=>{
  assert.equal(countWords('[b]L’école[/b] de Pré-au-Lard [img]https://example.org/a.png[/img]'),3)
})
test('dialogue colors and lists survive conversion',()=>{
  assert.equal(bbcodeToHtml('[color=#abc123]Texte[/color]'),'<span style="color:#abc123">Texte</span>')
  assert.equal(bbcodeToHtml('[ol][li]A[/li][/ol]'),'<ol><li>A</li></ol>')
})
test('round RP image and automatic height',()=>{
  const url=imageUrl('https://example.org/photo.png')
  assert.match(bbcodeToHtml(imageCode(url,210,'',true)),/border-radius:50%/)
  assert.match(bbcodeToHtml(imageCode(url,400,'',false)),/width:400px;height:auto/)
  assert.equal(imageUrl('file:///photo.png'),'')
})
test('the file signature determines the image format',async()=>{
  const file=new File(['RIFF0000WEBPVP8X0000',Uint8Array.of(2)],'odd.png',{type:'image/png'})
  const result=await inspectImage(file,'avatars')
  assert.equal(result.file.type,'image/webp')
  assert.ok(result.animated)
  await assert.rejects(inspectImage(new File(['not a picture'],'a.png',{type:'image/png'}),'pools'))
})
test('uploads cannot overwrite another image or persist a failed URL',async()=>{
  let linked=false
  const client={storage:{from:()=>({upload:async(p,f,opt)=>{
    assert.equal(opt.upsert,false)
    return {error:new Error('failed upload')}
  }})}}
  await assert.rejects(storePortrait(client,'image.png',{file:{type:'image/png'}},()=>{linked=true}),/failed upload/)
  assert.equal(linked,false)
})
