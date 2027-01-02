import Directory from './Directory'
import {directory} from '../publicForum'
import {meta} from '../wiki/catalog'
export const dynamic='force-dynamic'
export async function generateMetadata({searchParams}){
  const q=await searchParams
  const place=(await directory()).locations.find(p=>p.id===q.location)
  const path=place?'/rp?location='+place.id:q.view==='others'?'/rp?view=others':'/rp'
  return meta(path,place?.name||'Scènes RP et lieux du monde magique',place?.description||'Lis les scènes du forum Harry Potter à Poudlard, à Londres, au Ministère et à Godric’s Hollow.',!q.location||!!place)
}
export default async function Page(){return <Directory initial={await directory()} />}
