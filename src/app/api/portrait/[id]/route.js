import {readForum,isId} from '../../../publicForum'
export async function GET(req,{params}){
  const {id}=await params
  const field=new URL(req.url).searchParams.get('field')
  const missing=()=>new Response(null,{status:404})
  if(!isId(id)||!['avatar_url','companion_avatar_url','wand_image_url'].includes(field)) return missing()
  const media=await readForum('media',id)
  let src=media?.[field]
  if(!src) return missing()
  const pool=src.match(/^https:\/\/(?:piracy-seven|always-rp)\.vercel\.app\/api\/randimg\/([\w-]+)$/)
  if(pool){
    const redirect=await fetch('https://always-rp.vercel.app/api/randimg/'+pool[1],{redirect:'manual',cache:'no-store'})
    src=redirect.headers.get('location')
  }
  if(!src?.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL+'/storage/v1/object/public/avatars/')) return missing()
  const response=await fetch(src,{redirect:'error',cache:'no-store'})
  const type=response.headers.get('content-type')?.split(';')[0]
  if(!response.ok||!/^image\/(png|jpeg|webp|gif|avif)$/i.test(type))return missing()
  return new Response(response.body,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=60'}})
}
