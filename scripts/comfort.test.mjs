import test from 'node:test'
import assert from 'node:assert/strict'
import { currentPassage, keep, recall, readerOptions, scopedKey } from '../src/lib/comfort.mjs'

test('reading marks and message drafts are isolated per account, character and topic',()=>{
 const keys=['passage','message'].flatMap(type=>['a','b'].flatMap(user=>['one','two'].flatMap(char=>['s1','s2'].map(scene=>scopedKey(type,user,char,scene)))))
 assert.equal(new Set(keys).size,16)
 assert.equal(scopedKey('message','a',null,'s'),null)
})
test('invalid preferences restore defaults',()=>{
 assert.deepEqual(readerOptions({width:-5,size:300,spacing:0}),{width:48,size:19,spacing:1.65,font:'serif',align:'justify'})
 assert.equal(readerOptions({width:68}).width,68)
})
test('scrolling to the previous reply keeps the correct reading mark',()=>{
 const root={getBoundingClientRect:()=>({top:80}),querySelectorAll:()=>[[-600,0],[0,400]].map(([top,bottom],i)=>({dataset:{passage:String(i)},getBoundingClientRect:()=>({top,bottom,height:bottom-top})}))}
 assert.deepEqual(currentPassage(root),{id:'1',fraction:0.25})
})
test('blocked storage never crashes the editor',()=>{
 assert.equal(keep('draft','abc',true),false)
 assert.equal(recall('draft'),null)
})
test('short-lived drafts stay in the tab and clear after sending',()=>{
 const values=new Map()
 globalThis.window={sessionStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}}
 try{
   assert.ok(keep('draft','Texte',true))
   assert.equal(recall('draft',true),'Texte')
   assert.equal(recall('draft'),null)
   keep('draft','',true)
   assert.equal(values.size,0)
 }finally{delete globalThis.window}
})

test('reading preferences preserve previous spacing and width and allow ragged right text',()=>{
 const old = readerOptions({width:55,size:21,spacing:1.85})
 assert.deepEqual(old,{width:55,size:21,spacing:1.85,font:'serif',align:'justify'})
 const custom = {...old,font:'sans',align:'left'}
 assert.deepEqual(readerOptions(custom),custom)
})
