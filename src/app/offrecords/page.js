import OffRecords from './OffRecords'
import {music} from '../publicForum'
export const dynamic='force-dynamic'
export const metadata={title:'OffRecords | Always RP'}
export default async function Page({searchParams}){return <OffRecords selected={(await searchParams).playlist||null} initial={await music()}/>}