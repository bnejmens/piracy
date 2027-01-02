'use client'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import {supabase} from '@/lib/supabaseClient'
import SiteTopbar from '@/components/SiteTopbar'
import {visitorKey} from '@/lib/visitor'
import MemberScene from './MemberScene'
import PostHeader from './PostHeader'
import RpPostReader,{ReaderSurface} from '@/components/RpPostReader'
import styles from './writer.module.css'

export default function SceneAccess({data:d,target}){
  const [member,setMember]=useState(false)
  const [visitor,setVisitor]=useState(null)
  const [theme,chooseTheme]=useState('dark')
  const [start,read]=useState(null)
  useEffect(()=>{
    const {data}=supabase.auth.onAuthStateChange((_,session)=>{
      setMember(Boolean(session?.user))
      if(!session)setVisitor(visitorKey())
    })
    return ()=>data.subscription.unsubscribe()
  },[])
  useEffect(()=>{
    if(visitor && target && !member)document.getElementById('post-'+target)?.scrollIntoView()
  },[visitor,target,member])
  if(member)return <MemberScene/>
  if(!d)return <main className="min-h-screen bg-[#17111f] text-amber-50"><SiteTopbar title="Scènes RP"/>
    <section className="mx-auto max-w-xl p-8">{visitor?<><p>Scène réservée aux membres ou introuvable.</p>
    <Link className="underline" href={'/'+(new URLSearchParams(location.search).get('post')?'?post='+Number(new URLSearchParams(location.search).get('post')):'')}>Connexion</Link> · <Link href="/rp">Autres scènes</Link></>:'Ouverture de la scène…'}</section></main>
  const byline=p=><PostHeader number={p.post_number} knownAuthor={p} authorCharacterId={p.character_id}
    createdAt={p.created_at} onAvatarClick={p.character_id?()=>location.assign('/members?character='+p.character_id):undefined}/>
  const url='/rp/scene?topic='+d.id+'&page='
  const themeControls = (
    <div className={styles.themes} role="group" aria-label="Thème de lecture et de rédaction">
      <button type="button" aria-label="Thème sombre" title="Thème sombre" aria-pressed={theme === 'dark'} onClick={() => chooseTheme('dark')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A9 9 0 0 1 9.8 3.5a9 9 0 1 0 10.7 10.7Z" /></svg>
        <span>Sombre</span>
      </button>
      <button type="button" aria-label="Thème clair" title="Thème clair" aria-pressed={theme === 'light'} onClick={() => chooseTheme('light')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
        <span>Clair</span>
      </button>
    </div>
  )

  return <main className="min-h-screen bg-[#17111f] bg-cover bg-center bg-fixed text-[#f7e8d0]"
    style={{backgroundImage:'linear-gradient(#17111f99,#17111fcc),url('+JSON.stringify(d.background||'/images/wiki-forest-bg.webp')+')'}}>
    <SiteTopbar title="Scènes RP"/>
    <div className="mx-auto max-w-5xl space-y-4 p-3 md:p-6">
      <header className="flex flex-wrap items-center gap-3 rounded-xl bg-[#17111f]/90 p-4">
        <Link href={'/rp?location='+d.location_id} className="text-sm text-amber-200">← {d.place||'Scènes'}</Link>
        <h1 className="flex-auto font-serif text-xl text-amber-100">{d.title}</h1>
        {d.playlist&&<Link href={'/offrecords?playlist='+d.playlist}>♫ Bande-son</Link>}
      </header>
      {d.posts.map(p=><article key={p.id} id={'post-'+p.post_number} className={'rounded-2xl border border-white/20 bg-[#292335]/95 p-4 shadow-xl md:p-7 '+(Number(p.post_number)===target?'ring-2 ring-amber-200/70':'')}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{byline(p)}
          <button type="button" aria-haspopup="dialog" className="rounded-lg border border-amber-200/25 px-3 py-2 text-xs text-amber-100 hover:bg-amber-200/10" onClick={()=>read(p.id)}>⛶ Agrandir</button>
        </div>
        <div lang="fr" className="rp-body prose prose-invert min-w-0 max-w-none cursor-zoom-in break-words prose-headings:mt-4 prose-p:my-2 prose-li:my-1 prose-img:rounded-lg prose-hr:border-white/20"
          onClick={e=>{if(!e.target.closest('a,button,iframe')&&!window.getSelection()?.toString())read(p.id)}} dangerouslySetInnerHTML={{__html:p.html}}/>
      </article>)}
      <nav className="flex flex-wrap justify-between gap-3 rounded-xl bg-[#17111f]/90 p-4 text-amber-100">
        {d.page>1&&<Link href={url+(d.page-1)}>← Page précédente</Link>}
        <Link href={d.posts.length?'/?post='+d.posts.at(-1).post_number:'/'}>Se connecter pour répondre</Link>
        {d.page*20<d.total&&<Link href={url+(d.page+1)}>Page suivante →</Link>}
      </nav>
    </div>
    {start&&<ReaderSurface reading theme={theme} palette={styles.readerPalette} onClose={()=>read(null)}>
      <RpPostReader title={d.title} themeControls={themeControls} initialPosts={d.posts} startPostId={start} hasNext={false} hasPrevious={false} renderByline={byline} accountId={visitor} markerKey={null}/>
    </ReaderSurface>}
  </main>
}