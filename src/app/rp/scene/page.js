import {scene} from '../../publicForum'
import {meta} from '../../wiki/catalog'
import SceneAccess from './SceneAccess'
import {sanitizePost} from './postContent'
export const dynamic='force-dynamic'
export async function generateMetadata({searchParams}){
  const d=await scene(await searchParams)
  if(!d)return meta('/rp/scene','Lecture RP','Scène réservée aux membres ou introuvable.',false)
  return meta('/rp/scene?topic='+d.id+(d.page>1?'&page='+d.page:''),d.title+(d.page>1?' · Page '+d.page:''),'Scène RP · '+(d.place||'Always')+' · '+d.title)
}
export default async function Page({searchParams}){
  const q=await searchParams
  const d=await scene(q)
  if(!d)return <SceneAccess />
  const posts=d.posts.map(({content_html,...p})=>({...p,html:sanitizePost(content_html)}))
  return <SceneAccess data={{...d,posts}} target={Number(q.post)||null}/>
}