// src/app/wiki/create/page.js
'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import SiteTopbar from "@/components/SiteTopbar"
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import { seedTree } from '../categories'
import { makeCategoryPath, pathKey, pathLabel } from '../categoryPaths'

/* -------------------- Utils / taxonomie (identiques à /wiki) -------------------- */
function norm(s){return (s||'').toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function slugify(s){const n=norm(s);return n.replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'x'}
function colorFromString(s){const base=['#0ea5e9','#f59e0b','#8b5cf6','#10b981','#ef4444','#22d3ee','#a3e635','#f472b6'];let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return base[h%base.length]}

function buildTreeFromCardsMerged(cards){
  const roots = seedTree()
  const byL1 = new Map(), byL2 = new Map()
  for(const r of roots){ byL1.set(r.slug, r); for(const s of r.children||[]) byL2.set(`${r.slug}::${s.slug}`, s) }

  for(const c of (cards||[])){
    const c1Label=(c.category||'').trim()||'Divers', c1=slugify(c1Label)
    const c2Label=(c.subcategory||'').trim(),       c2=c2Label?slugify(c2Label):''
    const c3Label=(c.sub_subcategory||'').trim(),   c3=c3Label?slugify(c3Label):''

    if(!byL1.has(c1)){
      const color=(['univers','personnages','magie'].includes(c1))?(c1==='univers'?'#0ea5e9':c1==='personnages'?'#f59e0b':'#8b5cf6'):colorFromString(c1)
      const node={ id:`cat-${c1}`, slug:c1, label:c1Label, color, children:[] }
      roots.push(node); byL1.set(c1,node)
    }
    const n1=byL1.get(c1)

    if(c2){
      const key=`${c1}::${c2}`
      if(!byL2.has(key)){
        const node={ id:`cat-${c1}-${c2}`, slug:c2, label:c2Label, color:n1.color, children:[] }
        n1.children.push(node); byL2.set(key,node)
      }
      const n2=byL2.get(key)
      if(c3 && !(n2.children||[]).some(n=>n.slug===c3)){
        n2.children.push({ id:`cat-${c1}-${c2}-${c3}`, slug:c3, label:c3Label, color:n1.color, children:[] })
      }
    }
  }
  const sortRec=arr=>{arr.sort((a,b)=>norm(a.label).localeCompare(norm(b.label))); arr.forEach(x=>sortRec(x.children||[]))}
  sortRec(roots)
  return roots
}

function findById(tree, id){
  if(!id) return null
  const st=[...tree]
  while(st.length){ const n=st.pop(); if(n.id===id) return n; if(n.children?.length) st.push(...n.children) }
  return null
}

/* -------------------- Rareté + image -------------------- */
const RARITY={commun:{label:'Commune',ring:'ring-gray-300/50',text:'text-gray-200'},rare:{label:'Rare',ring:'ring-sky-300/60',text:'text-sky-200'},epique:{label:'Épique',ring:'ring-violet-300/70',text:'text-violet-200'},legendaire:{label:'Légendaire',ring:'ring-amber-300/80',text:'text-amber-200'}}
function srcForDisplay(url){ if(!url) return '/images/card-bg.png'; try{const u=new URL(url); const isSupabase=u.hostname.endsWith('.supabase.co'); return isSupabase?url:`/api/img?u=${encodeURIComponent(url)}`}catch{return `/api/img?u=${encodeURIComponent(url)}`}}

function Field({label,children}){return(<div className="space-y-2"><div className="text-sm text-white/80">{label}</div>{children}</div>)}

/* ======================================================================= */

export default function CreateCardPage(){
  const router=useRouter()

  // Session
  const [admin,setAdmin]=useState(null)
  const [userId,setUserId]=useState(null)
  useEffect(()=>{let ignore=false; (async()=>{
    const {data:{session}}=await supabase.auth.getSession()
    if(!session){ if(!ignore) router.replace('/auth'); return }
    const {data} = await supabase.from('profiles').select('is_admin').eq('user_id',session.user.id).maybeSingle()
    if(!ignore){ setUserId(session.user.id); setAdmin(data ? !!data.is_admin : null) }
  })(); return ()=>{ignore=true}},[router])

  // Arbre (seed + cartes) — même logique que /wiki
  const [tree,setTree]=useState([])
  const [loadingCats,setLoadingCats]=useState(true)

  
async function reloadTree() {
  setLoadingCats(true)
  setTree(seedTree())
  setLoadingCats(false)
}

  useEffect(()=>{ reloadTree() },[])

  // Sélections
  const roots=tree
  const [l1,setL1]=useState(null)
  const l1Node=useMemo(()=>findById(tree,l1),[tree,l1])
  const l2List=l1Node?.children||[]
  const [l2,setL2]=useState(null)
  const l2Node=useMemo(()=>findById(tree,l2),[tree,l2])
  const l3List=l2Node?.children||[]
  const [l3,setL3]=useState('')
  const [selectedPaths,setSelectedPaths]=useState([])

  useEffect(()=>{ if(!loadingCats && roots?.length && !l1) setL1(roots[0].id) },[loadingCats,roots,l1])
  useEffect(()=>{ setL2(l1Node?.children?.[0]?.id||null); setL3('') },[l1])
  useEffect(()=>{ setL3('') },[l2])

  // Form carte
  const [title,setTitle]=useState('')
  const [description,setDescription]=useState('')
  const [rarity,setRarity]=useState('commun')
  const [imageUrl,setImageUrl]=useState('')

  const rarityDef=RARITY[rarity]||RARITY.commun
  const currentCatColor=l1Node?.color||'#60a5fa'

  
  const currentPath = makeCategoryPath(findById(tree,l1), findById(tree,l2), l3 ? findById(tree,l3) : null)
  const addCurrentPath = () => {
    if (!currentPath) return
    setSelectedPaths(prev => prev.some(p => pathKey(p) === pathKey(currentPath)) ? prev : [...prev, currentPath])
  }

  /* ---------- Soumission carte normale ---------- */
  const submit = async () => {
    if(!userId){ alert('Session requise'); return }
    const catNode=findById(tree,l1), subNode=l2?findById(tree,l2):null, sub2Node=l3?findById(tree,l3):null

    const paths = selectedPaths.length ? selectedPaths : (currentPath ? [currentPath] : [])
    if (!paths.length) { alert('Choisis au moins une catégorie et une sous-catégorie.'); return }
    const primary = paths[0]
    const safeTitle = (title||'').trim() || `Nouvelle carte`
    const safeDesc  = (description||'').trim() || `Carte créée par l’utilisateur.`
    const payload = {
      owner_id: userId,
      title: safeTitle,
      description: safeDesc,
      category: primary.category,
      subcategory: primary.subcategory,
      sub_subcategory: primary.sub_subcategory,
      category_paths: paths,
      rarity,
      image_url: (imageUrl||'').trim() || null,
    }
    const { error } = await supabase.from('cards').insert(payload)
    if(error){ alert(error.message||'Échec de la création'); return }
    router.push('/wiki')
  }

  /* ---------- UI ---------- */
  const CategoryPills = () => (
    <>
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-white/80 text-sm">Catégories</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {roots.map(c=>(
          <button key={c.id} onClick={()=>setL1(c.id)}
            className={`px-3 py-1.5 rounded-full border transition ${l1===c.id?'bg-white/15 border-white/30':'bg-white/5 border-white/15 hover:bg-white/10'}`}
            style={{boxShadow:`inset 0 0 0 1px ${l1===c.id?(c.color||currentCatColor):'transparent'}`}}>
            <span className="inline-flex items-center gap-2 text-white/90">
              <span className="inline-block w-2.5 h-2.5 rounded-full" style={{background:c.color||currentCatColor}} />
              {c.label}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between mt-4">
        <div className="text-white/80 text-sm">Sous-catégories</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {l2List.map(s=>(
          <button key={s.id} onClick={()=>{setL2(s.id); setL3('')}}
            className={`px-2.5 py-1.5 rounded-full border text-sm transition ${l2===s.id?'bg-white/15 border-white/30':'bg-white/5 border-white/15 hover:bg-white/10'}`}>
            <span className="text-white/85">{s.label}</span>
          </button>
        ))}
      </div>

      {(l3List?.length||0)>0 && (
        <>
          <div className="flex items-center justify-between mt-4">
            <div className="text-white/80 text-sm">Sous-sous-catégories (optionnel)</div>
                      </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={()=>setL3('')}
              className={`px-2.5 py-1.5 rounded-full border text-sm transition ${l3===''?'bg-white/15 border-white/30':'bg-white/5 border-white/15 hover:bg-white/10'}`}>
              Aucune
            </button>
            {l3List.map(s3=>(
              <button key={s3.id} onClick={()=>setL3(s3.id)}
                className={`px-2.5 py-1.5 rounded-full border text-sm transition ${l3===s3.id?'bg-white/15 border-white/30':'bg-white/5 border-white/15 hover:bg-white/10'}`}>
                {s3.label}
              </button>
            ))}
          </div>
        </>
      )}
      </div>
      <div className="rounded-lg border border-white/15 bg-white/5 p-3 space-y-2">
        <div className="text-sm text-white/80">Classements de cette carte</div>
        <p className="text-xs text-white/60">Choisis un emplacement ci-dessus, puis ajoute-le. Répète pour classer la même carte dans plusieurs catégories.</p>
        <button type="button" onClick={addCurrentPath} disabled={!currentPath}
          className="rounded-lg bg-cyan-300/90 px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-cyan-200 disabled:opacity-50">
          + Ajouter cet emplacement
        </button>
        {selectedPaths.length > 0 && <div className="space-y-1.5">
          {selectedPaths.map(p => <div key={pathKey(p)} className="flex items-center justify-between gap-2 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-sm text-white/90">
            <span>{pathLabel(p)}</span>
            <button type="button" onClick={() => setSelectedPaths(prev => prev.filter(x => pathKey(x) !== pathKey(p)))} className="text-red-200 hover:text-red-100">Retirer</button>
          </div>)}
        </div>}
        {!selectedPaths.length && <p className="text-xs text-white/60">Sans ajout manuel, l&apos;emplacement actuellement sélectionné sera utilisé à la création.</p>}
      </div>
    </>
  )

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-slate-950">
      {/* BG */}
      <div className="absolute inset-0 -z-20">
        <Image src="/images/wiki-forest-bg.webp" alt="" fill priority className="object-cover opacity-60" />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/40 via-slate-900/25 to-slate-950/50" />

      <SiteTopbar title="Créer une carte" />
      <div className="relative z-10 mx-auto max-w-6xl p-3 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-end gap-3">
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <button onClick={()=>router.back()} className="rounded-lg bg-white/10 hover:bg-white/15 px-4 py-2 border border-white/20 text-white">Retour</button>
            <button onClick={submit} disabled={!userId} className="rounded-lg bg-emerald-500/90 hover:bg-emerald-500 px-4 py-2 text-white disabled:opacity-50">{admin === null ? 'Créer' : admin ? 'Publier' : 'Soumettre à validation'}</button>
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          {/* gauche */}
          <section className="min-w-0 space-y-6 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md sm:p-5">
            {loadingCats ? (
              <div className="text-white/70 text-sm">Chargement des catégories…</div>
            ) : (
              <CategoryPills />
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Titre">
                <input className="w-full rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-white outline-none"
                       value={title} onChange={e=>setTitle(e.target.value)} placeholder="Titre de la carte" />
              </Field>

              <Field label="Rareté">
                <select className="w-full rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-white outline-none"
                        value={rarity} onChange={e=>setRarity(e.target.value)}>
                  <option value="commun" className="text-slate-900">Commun</option>
                  <option value="rare" className="text-slate-900">Rare</option>
                  <option value="epique" className="text-slate-900">Épique</option>
                  <option value="legendaire" className="text-slate-900">Légendaire</option>
                </select>
              </Field>

              <div className="md:col-span-2">
                <Field label="Description">
                  <textarea className="w-full min-h-28 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-white outline-none"
                            value={description} onChange={e=>setDescription(e.target.value)}
                            placeholder="Description (Markdown ou texte)" />
                </Field>
              </div>

              <div className="md:col-span-2">
                <Field label="Image (URL)">
                  <input className="w-full rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-white outline-none"
                         value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://..." />
                </Field>
              </div>
            </div>
          </section>

          {/* droite : preview */}
          <section className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-5">
            <div className="text-white/80 text-sm mb-3">Aperçu</div>
            <div className={`relative aspect-[4/5] rounded-xl overflow-hidden ring-2 ${rarityDef.ring}`}
                 style={{ borderColor: currentCatColor }} title={title || 'Aperçu'}>
 <Image
  src={srcForDisplay(imageUrl)}
  alt=""
  fill
  unoptimized
  className="object-cover"
/>
              <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-white font-medium truncate">{title || 'Titre de la carte'}</div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full border ${rarityDef.text} ${rarityDef.ring}`}>
                    {RARITY[rarity]?.label || 'Commune'}
                  </span>
                </div>
                <div className="mt-1 text-white/80 text-xs line-clamp-2">
                  {description || 'Votre description apparaîtra ici.'}
                </div>
              </div>
              <div className="absolute top-2 left-2 inline-flex items-center gap-2 text-[11px] px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white">
                <span className="inline-block w-2 h-2 rounded-full" style={{ background: currentCatColor }} />
                {l1Node?.label || 'Catégorie'}{l2Node?` • ${l2Node.label}`:''}{l3?` • ${(findById(tree,l3)?.label||'')}`:''}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
