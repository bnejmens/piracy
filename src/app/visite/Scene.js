'use client'
import Link from 'next/link'
import {useState} from 'react'
import SceneWriter from '../rp/scene/SceneWriter'
import RpPostReader,{ReaderSurface} from '@/components/RpPostReader'
import {formatPost} from '../rp/scene/postContent'
import styles from '../rp/scene/writer.module.css'
import s from './visit.module.css'

export default function Scene({zone}){
  const [theme,chooseTheme]=useState('dark')
  const [start,read]=useState(null)
  const [trial,show]=useState('')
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
  const posts=[{id:'iris',author:'Iris Bell',text:zone.text},{id:'basile',author:'Basile Fox',text:zone.reply}]
  if(trial) posts.push({id:'guest',author:'Toi · Essai privé',text:trial})
  const byline = p=><strong className={s.author}><span>{p.author[0]}</span>{p.author}</strong>
  return <section className={s.scene}>
    <small>{zone.name} · {zone.place}</small>
    <h1>{zone.title}</h1>
    <p>Scène fictive · Ton brouillon reste sur cet appareil. Rien ne sera publié.</p>
    <div className={s.split}>
      <div className={s.editor}>
        <SceneWriter demo draftKey={'always:visit:draft:guest:'+zone.id} theme={theme} themeControls={themeControls}
          activeTopic={zone} dialogueColor="#ecd7a2" onSubmitPost={raw=>{
            show(raw)
            read('guest')
            return false
          }}/>
      </div>
      <div className={s.feed}>{posts.map(p=><article key={p.id}>
        <div>{byline(p)}<button type="button" onClick={()=>read(p.id)}>⛶ Agrandir</button></div>
        <div className="rp-preview" lang="fr" dangerouslySetInnerHTML={{__html:formatPost(p.text)}} />
      </article>)}</div>
    </div>
    <Link className={s.gold} href="/#inscription">Créer mon compte →</Link>
    {start && <ReaderSurface reading theme={theme} palette={styles.readerPalette} onClose={()=>read(null)}>
      <RpPostReader title={zone.title} themeControls={themeControls} initialPosts={posts.map(p=>({...p,html:formatPost(p.text)}))}
        startPostId={start} hasNext={false} hasPrevious={false} renderByline={byline}
        accountId="visitor" markerKey={'always:visit:reading:'+zone.id} />
    </ReaderSurface>}
  </section>
}
