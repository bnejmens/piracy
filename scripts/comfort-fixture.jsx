'use client'

// Mounted only by CI in its isolated build with dummy content.
import { useState } from 'react'
import SceneWriter from '@/app/rp/scene/SceneWriter'
import RpPostReader from '@/components/RpPostReader'
import styles from '@/app/rp/scene/writer.module.css'
import { recall } from '@/lib/comfort.mjs'
const topic={id:'scene',title:'La salle commune'}
const posts=['a','b','c'].map(id=>({id,html:'<p>Lecture de la scène.</p>'.repeat(45)}))
export default function Fixture(){
 const [reader,setReader]=useState(null)
 const [edit,setEdit]=useState(false)
 const [char,setChar]=useState('one')
 const key='always:rp:'+(edit?'edit':'draft')+':fixture:'+char+':scene'
 return <main className="bg-slate-950 text-white">
   <button onClick={()=>setReader(recall('test-position')||{id:'b'})}>Liseuse</button>
   <button onClick={()=>setChar(char==='one'?'two':'one')}>Personnage</button>
   <button onClick={()=>setEdit(!edit)}>Édition</button>
   <SceneWriter key={key} draftKey={key} activeTopic={topic} theme="dark" dialogueColor="#eeccee"
     initialText={edit?'Texte initial':''} onCancelEdit={edit?()=>setEdit(false):undefined} onSubmitPost={async()=>false}/>
   {reader && <RpPostReader title={topic.title} accountId="fixture" theme="dark" palette={styles.readerPalette}
     initialPosts={posts} startPostId={reader.id} initialFraction={reader.fraction} markerKey="test-position"
     renderByline={p=>p.id} onClose={()=>setReader(null)}/>}
 </main>
}
