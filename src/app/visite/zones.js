import Image from 'next/image'
import s from './visit.module.css'
const zones=[['hogwarts','Poudlard','poudlard'],['london','Londres','londres'],['godrics-hollow','Godric’s Hollow','godrics-hollow'],['ministry','Ministère','ministere-magie']]
export function Zones(){
  return <div className={s.zones}>{zones.map(([id,name,slug])=>
    <a key={id} href={'/rp#'+slug} className={s.zone}>
      <Image src={'/images/rp/zone-'+id+'.png'} alt="" fill sizes="(max-width:760px) 50vw, 310px" />
      <div><strong>{name}</strong><span>Explorer les lieux →</span></div>
    </a>)}</div>
}
