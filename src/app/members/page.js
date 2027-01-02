import Members from './Members'
import {roster} from '../publicForum'
import {meta} from '../wiki/catalog'
export const dynamic='force-dynamic'
export async function generateMetadata({searchParams}){
  const q=await searchParams
  const c=(await roster()).find(c=>c.id===q.character)
  return c?meta('/members?character='+c.id,c.name,c.bio?.slice(0,160)||c.name):
    meta('/members','Personnages du forum','Découvre les fiches et les histoires des personnages d’Always.',!q.character)
}
export default async function Page({searchParams}){
  const q=await searchParams
  return <Members initial={await roster()} selected={q.character||null}/>
}