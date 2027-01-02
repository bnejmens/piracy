'use client'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import SoundTrigger from '@/components/audio/SoundTrigger'
import { zones, Zones } from './zones'
import s from './visit.module.css'
const Scene = dynamic(()=>import('./Scene'),{loading:()=> <p role="status">Ouverture de la scène…</p>})
const links = [
  ['profile','Personnages','/personnages'], ['lore','Wiki & Lore','/wiki'],
  ['rp','Scènes RP','#scenes'], ['member','Scénarios','/personnages#scenarios'], ['messages','Premiers pas','/rejoindre']
]
export default function Visit(){
  const [view,setView]=useState('')
  useEffect(()=>{
    function navigate(){
      setView(window.location.hash.slice(1))
      window.scrollTo(0,0)
    }
    navigate()
    window.addEventListener('hashchange',navigate)
    return ()=>window.removeEventListener('hashchange',navigate)
  },[])
  const zone=zones.find(z=>z.id===view)
  const lobby=!zone && view!=='scenes'
  return <main className={s.visit} style={{'--art':lobby?'url(/images/dashboard-window.webp)':zone?'url(/images/rp/zone-'+zone.id+'.png)':'url(/images/rp/rp-ambient-bg.png)'}}>
    <nav className={s.top}>
      <a href="#salon">⭒ Always ⭒</a>
      {!lobby && <a href={zone?'#scenes':'#salon'}>← {zone?'Zones RP':'Salon'}</a>}
      <SoundTrigger />
      <Link href="/">Connexion</Link>
    </nav>
    {lobby ? <section className={s.lobby}>
      <small>Visite libre</small>
      <h1>Bienvenue sur Always</h1>
      <div className={s.orbit}>{links.map(([icon,label,url])=>
        <a key={icon} href={url}><Image src={'/images/'+icon+'-icon.png'} width={180} height={180} alt="" /><span>{label}</span></a>)}</div>
      <a className={s.gold} href="#scenes">Explorer les scènes RP →</a>
    </section> : zone ? <Scene key={view} zone={zone}/> :
    <section className={s.map}>
      <small>Visite libre · Scènes de démonstration</small>
      <h1>Où veux-tu jouer ?</h1>
      <Zones />
      <a href="/univers">Découvrir le contexte du forum →</a>
    </section>}
  </main>
}
