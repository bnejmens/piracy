import 'server-only'
import {cache} from 'react'
import {createClient} from '@supabase/supabase-js'

export const isId=value=>typeof value==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
export const readForum=cache(async (view,id=null,number=null,page=1)=>{
  const key=process.env.ALWAYS_PUBLIC_READER
  if(!key) return null
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(input,options)=>fetch(input,{...options,cache:'no-store'})}
  })
  const {data,error}=await db.rpc('always_public_reader',{p_key:key,p_view:view,p_id:id,p_number:number,p_page:page})
  if(error){console.error('Lecture publique indisponible',view,error.code);return null}
  return data
})
function image(value,id,field='avatar_url'){
  if(!value || !isId(id)) return null
  if(value.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL+'/storage/v1/object/public/avatars/'))
    return '/api/portrait/'+id+'?field='+field
  if(/^https:\/\/(?:piracy-seven|always-rp)\.vercel\.app\/api\/randimg\/[\w-]+$/.test(value))
    return '/api/portrait/'+id+'?field='+field
  return /^https:\/\//.test(value) && !value.includes('.supabase.co/') ? value : null
}
export const directory=cache(async()=>{
  const d=await readForum('directory')
  return {zones:d?.zones||[],locations:d?.locations||[],topics:d?.topics||[],people:(d?.people||[]).map(p=>({...p,avatar_url:image(p.avatar_url,p.id)}))}
})
export const roster=cache(async()=> (await readForum('members')||[]).map(c=>({
  ...c,avatar_url:image(c.avatar_url,c.id),wand_image_url:image(c.wand_image_url,c.id,'wand_image_url'),
  companion_avatar_url:image(c.companion_avatar_url,c.id,'companion_avatar_url'),
  character_relationships:(c.character_relationships||[]).map(r=>({...r,other:{...r.other,avatar_url:image(r.other.avatar_url,r.other.id)}}))
})))
export async function scene(params){
  const n=Number(params.post)
  const page=Number(params.page||1)
  if(params.post!==undefined && (!Number.isSafeInteger(n)||n<1)) return null
  if(!n && !isId(params.topic)) return null
  if(!Number.isInteger(page)||page<1||page>100000) return null
  const d=await readForum('scene',n?null:params.topic,n||null,page)
  if(!d || d.page>Math.max(1,Math.ceil(d.total/20))) return null
  return {...d,posts:(d.posts||[]).map(p=>({...p,avatar_url:image(p.avatar_url,p.character_id)}))}
}
export async function music(){
  return (await readForum('music')||[]).map(p=>({
    id:p.id,title:p.title,description:p.description,is_public:true,tracks:p.tracks||[],
    cover_url:p.cover_url?.includes('.supabase.co/')?null:p.cover_url,
    creatorName:p.name||'Always',character:{name:p.name,avatar_url:image(p.avatar_url,p.character_id)}
  }))
}
