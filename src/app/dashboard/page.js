// src/app/dashboard/page.js
'use client'
import {visitorKey} from '@/lib/visitor'

import { activeCharacter as resolveActive, activateCharacter } from '@/lib/characters.mjs'

import { useEffect, useState, useMemo } from 'react'
import Image from 'next/image'
import { supabase } from '../../lib/supabaseClient'
import { useRouter } from 'next/navigation'
import useCharacterSubscriptions from '@/hooks/useCharacterSubscriptions'
import NotificationsWidget from '@/components/NotificationsWidget'
import SoundTrigger from '@/components/audio/SoundTrigger'
import MaraudersPresence from '@/components/MaraudersPresence'
import styles from './Dashboard.module.css'

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)) }

export default function DashboardPage() {
  const router = useRouter()

  // state
  const [profile, setProfile] = useState(null)
  const guest=profile?.visitor===true
  const [character, setCharacter] = useState(null)
  const [myChars, setMyChars] = useState([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [hasNewMessage, setHasNewMessage] = useState(false)
  const [hasNewRP, setHasNewRP] = useState(false)
  const [hasNewNotif, setHasNewNotif] = useState(false)

  // responsive geometry
  const [radius, setRadius] = useState(180)
  const [iconSize, setIconSize] = useState(110)
  const [centerSize, setCenterSize] = useState(180)

 // Pseudo joueur (profil)
 const [pseudoInput, setPseudoInput] = useState('');
 const [savingPseudo, setSavingPseudo] = useState(false);

 async function savePseudo() {
   if (!profile?.user_id) return;
   const v = (pseudoInput || '').trim();
   if (v.length < 2 || v.length > 64 || v.includes("@")) { alert("Choisis un pseudo de 2 à 64 caractères sans @."); return; }
   setSavingPseudo(true);
   const { error } = await supabase
     .from('profiles')
     .update({ pseudo: v })
     .eq('user_id', profile.user_id);
   setSavingPseudo(false);
   if (error) { alert(error.code === '23505' ? 'Ce pseudo de compte est déjà utilisé.' : 'Impossible de modifier le pseudo.'); return; }
   setProfile(p => ({ ...(p||{}), pseudo: v }));
   alert('Pseudo mis à jour ✓');
 }

  // hook de souscriptions temps réel
  useCharacterSubscriptions(character?.id, {
    onNewMessage: () => setHasNewMessage(true),
    onNewRP: () => setHasNewRP(true)
  })

  const actions = useMemo(() => ([
    { key:'messages', label:'Messages', href:'/messages', icon:'/images/msg-icon.png',    ring:'ring-amber-300/80',  glow:'bg-amber-300/30'  },
    { key:'rp',       label:'RP',       href:'/rp',       icon:'/images/rp-icon.png',     ring:'ring-cyan-300/80',   glow:'bg-cyan-300/30'   },
    { key:'profile',  label:'Profil',   href:'/profile',  icon:'/images/profile-icon.png',ring:'ring-sky-300/80',    glow:'bg-sky-300/30'    },
    { key:'lore',     label:'Lore',     href:'/wiki?view=forum',     icon:'/images/lore-icon.png',   ring:'ring-violet-300/80', glow:'bg-violet-300/30' },
    { key:'members',  label:'Membres',  href:'/members',  icon:'/images/member-icon.png', ring:'ring-fuchsia-300/80',glow:'bg-fuchsia-300/30'},
{ key:'randomvava', label:'Random Vava', href:'/randomvava', icon:'/images/avatar-icon.png', ring:'ring-emerald-300/80', glow:'bg-emerald-300/30' },
{ key:'offrecords', label:'OffRecords', href:'/offrecords', icon:'/images/radio-icon.png', ring:'ring-rose-300/80', glow:'bg-rose-300/30' },

  ].map(item=>guest?({...item,...({
    messages:{href:'/rejoindre',label:'Premiers pas'},
    profile:{href:'/personnages',label:'Personnages'},
    randomvava:{href:'/personnages#scenarios',label:'Scénarios'}
  }[item.key]||{})}):item)), [guest])

  const positioned = useMemo(() => {
    const N = actions.length
    return actions.map((a, i) => {
      const angle = (2 * Math.PI * i) / N - Math.PI / 2
      return { ...a, x: Math.cos(angle), y: Math.sin(angle) }
    })
  }, [actions])

  useEffect(() => {
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const base = Math.min(w, h);

    // L'anneau doit rester intégralement visible, même à 320px
    // ou en paysage sur un petit écran, sans toucher aux pas du Maraudeur.
    const compact = w < 640 || h < 480
    const icon = Math.round(compact ? clamp(base * 0.15, 48, 74) : clamp(base * 0.12, 70, 110))
    const widthLimit = (w - icon) / 2 - 16
    const topReserve = h < 520 ? 100 : h < 700 ? 120 : 150
    const heightLimit = (h - topReserve - icon) / 2
    const targetRadius = compact ? clamp(base * 0.36, 105, 210) : clamp(base * 0.38, 160, 300)
    const nextRadius = Math.round(clamp(Math.min(targetRadius, widthLimit, heightLimit), 75, 300))
    const desiredCenter = compact ? clamp(base * 0.34, 96, 170) : clamp(base * 0.34, 150, 380)
    const maxCenter = 2 * Math.max(36, nextRadius - icon * 0.55 - 10)

    setIconSize(icon)
    setRadius(nextRadius)
    setCenterSize(Math.round(Math.min(desiredCenter, maxCenter)))
  };
  onResize();
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}, []);

  // Changement atomique : la même opération que le menu de la topbar.
  const setActiveCharacter = async (charId) => {
    if (!profile?.user_id || !charId) return;

    const { error } = await activateCharacter(supabase, charId);
    if (error) { alert(error.message); return; }

    const { data: ch } = await supabase.from('characters')
      .select('id, name, avatar_url, gender, is_active, is_archived')
      .eq('id', charId)
      .eq('user_id', profile.user_id)
      .maybeSingle();

    setCharacter(ch || null);
    setMyChars(chars => chars.map(c => ({ ...c, is_active: c.id === charId })));
    setPickerOpen(false);
    window.dispatchEvent(new CustomEvent('piracy:active-character-changed', {
      detail: { characterId: charId },
    }));
  }

  // chargement initial
  useEffect(() => {
    const run = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
      visitorKey()
        setProfile({visitor:true,pseudo:'Visiteur'})
        setLoading(false)
        return
      }

      const { data: prof, error: e1 } = await supabase
        .from('profiles').select('id,user_id,pseudo,avatar_url,genre,active_character_id,is_admin').eq('user_id', session.user.id).maybeSingle()
      if (e1) { setError(e1.message); setLoading(false); return }
      setProfile(prof)

      const { data: chars, error: charactersError } = await supabase
        .from('characters')
        .select('id, name, avatar_url, gender, is_active, is_archived')
        .eq('user_id', session.user.id)
        .eq('is_archived', false)
        .order('created_at', { ascending: true })
      if (charactersError) {
        setError(charactersError.message)
      } else {
        setMyChars(chars || [])
        setCharacter(resolveActive(chars, prof?.active_character_id))
      }

      setLoading(false)
    }
    run()
  }, [router])

  // affichage
  const displayName =
    character?.name?.trim()
    || profile?.pseudo?.trim()
    || 'Joueur'

  const displayGenre  = character?.gender || profile?.genre || null
  const displayAvatar = character?.avatar_url || profile?.avatar_url || null
  const nameClass =
    displayGenre === 'féminin'
      ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400'
      : displayGenre === 'masculin'
        ? 'text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-400'
        : 'text-white'

  return (
    <main className={`fixed inset-0 overflow-hidden ${styles.dashboard}`}>

      {/* Nom + bouton changement perso */}
      <div className="absolute left-3 top-3 z-40 flex max-w-[calc(100vw-155px)] flex-wrap items-center gap-1 sm:left-8 sm:top-6 sm:max-w-none"> 
        <span className={`text-xl md:text-2xl font-semibold tracking-wide drop-shadow ${nameClass}`} style={{ textShadow: '0 1px 10px rgba(0,0,0,.5)' }}>
          {displayName}
        </span>
        {!!myChars.length && (
          <button
            onClick={() => setPickerOpen(true)}
            className="rounded-full border border-white/30 bg-white/15 px-2 py-1 text-xs text-white/90 backdrop-blur-md hover:bg-white/20 sm:ml-3"
            title="Changer de personnage"
          >
            Changer
          </button>
        )}

      </div>

      {/* BG */}
      <div className="absolute inset-0 -z-20">
        <Image src="/images/dashboard-window.webp" alt="" fill priority className={styles.background} />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/30 via-slate-900/25 to-slate-950/60" />

      {/* Carte du Maraudeur : présences sur le fond, sans bloquer les clics */}
      {profile?.user_id && <MaraudersPresence />}

      <div className="absolute right-3 top-3 z-40 flex flex-col items-end gap-2 sm:right-8 sm:top-6">
        <button
          type="button"
          onClick={async()=>{if(!guest) await supabase.auth.signOut(); router.push('/')}}
          className="rounded-full border border-white/25 bg-white/25 backdrop-blur-md px-3 py-1.5 text-white/90 text-md hover:bg-white/20 focus:outline-none"
        >
          {guest?'Se connecter':'Se déconnecter'}
        </button>

        <div className="flex items-center gap-2">
          <SoundTrigger />
          <a
            href="http://www.root-top.com/topsite/obsession27/in.php?ID=27814"
            target="_blank"
            rel="noopener"
            aria-label="Voter pour Always sur Root-Top (nouvel onglet)"
            title="Voter pour Always"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-amber-200/25 bg-white/10 text-amber-100 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 21h8m-4-4v4M7 4h10v8a5 5 0 0 1-10 0V4Zm0 2H4v2a4 4 0 0 0 3 4m10-6h3v2a4 4 0 0 1-3 4" />
            </svg>
          </a>
          {profile?.user_id && <NotificationsWidget />}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="absolute inset-0 grid place-items-center text-white/80">Chargement…</div>
      ) : error ? (
        <div className="absolute inset-0 grid place-items-center text-rose-200">Erreur : {error}</div>
      ) : !profile ? (
        <div className="absolute inset-0 grid place-items-center text-rose-200">Profil introuvable</div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <div className={`relative ${styles.controls}`} style={{
            '--compact-ring-radius': `${radius}px`,
            '--compact-icon-size': `${iconSize}px`,
            '--compact-portrait-size': `${centerSize}px`,
          }}>

            {/* Avatar central */}
            <div className="relative mx-auto"
              style={{ width: 'var(--portrait-size)', height: 'var(--portrait-size)' }}>
              {guest ? <a href="/rp" className="absolute inset-0 grid place-content-center rounded-full bg-[#1a1025ce] text-center font-serif text-amber-100 ring-1 ring-amber-100/60 hover:bg-[#312140]"><span className="text-xl">⭒ Always ⭒</span><span className="mt-1 text-xs">Explorer les RP →</span></a> : displayAvatar ? (
                <a
                  href={displayAvatar}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Ouvrir le portrait de ${displayName} (nouvel onglet)`}
                  className="group absolute inset-0 z-10 cursor-zoom-in rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayAvatar}
                    alt=""
                    className="pointer-events-none h-full w-full rounded-full object-cover shadow-xl ring-1 ring-amber-300/45 transition-transform duration-300 group-hover:scale-[1.28] group-focus-visible:scale-[1.28] motion-reduce:transition-none"
                  />
                </a>
              ) : (
                <div className="grid h-full w-full place-items-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-6xl text-white/85 ring-1 ring-amber-300/45">
                  {(displayName || '?')[0]?.toUpperCase()}
                </div>
              )}
            </div>

            {/* Choix personnage */}
{pickerOpen && (
  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4">
    <div className="max-h-[90dvh] w-full max-w-[720px] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-slate-950/90 p-3 text-white shadow-2xl backdrop-blur-xl sm:p-5">

      {/* Pseudo joueur */}
      <div className="mb-4 rounded-xl border border-white/15 bg-white/5 p-3">
        <label className="text-sm text-white/90">Ton pseudo de joueur</label>
        <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
          <input
            value={pseudoInput}
            onChange={(e)=>setPseudoInput(e.target.value)}
            onKeyDown={(e)=>{ if (e.key==='Enter') savePseudo() }}
            placeholder="Ex: BlackBeard"
            className="min-w-0 w-full flex-1 rounded-md border border-white/20 bg-white/10 px-3 py-2 outline-none placeholder-white/60"
          />
          <button
            onClick={savePseudo}
            disabled={savingPseudo}
            className="rounded-md border border-white/20 bg-emerald-300 text-slate-900 px-3 py-2 hover:bg-emerald-200 disabled:opacity-60"
          >
            {savingPseudo ? '…' : 'Enregistrer'}
          </button>
        </div>
        <p className="mt-1 text-[11px] text-white/60">Met à jour le pseudo du compte.</p>
      </div>

      <div className="my-3 h-px bg-white/10" aria-hidden />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Choisir le personnage actif</h3>
        <button
          onClick={()=>setPickerOpen(false)}
          className="rounded-md bg-white/10 border border-white/20 px-3 py-1.5 hover:bg-white/15"
        >
          Fermer
        </button>
      </div>

      {/* Grille des personnages */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
        {myChars.map(ch => (
          <button key={ch.id} onClick={()=>setActiveCharacter(ch.id)}
            className={`group relative rounded-xl p-3 border transition text-left
              ${ch.is_active ? 'bg-white/15 border-white/35' : 'bg-white/5 border-white/15 hover:bg-white/10'}`}
            title={ch.name}
          >
            <div className="mx-auto h-16 w-16 overflow-hidden rounded-full bg-white/5 ring-2 ring-white/20 sm:h-20 sm:w-20">
              {ch.avatar_url
                ? <img src={ch.avatar_url} alt="" className="w-full h-full object-cover" />
                : <div className="grid place-items-center w-full h-full text-white/70 text-xl">
                    {(ch.name?.[0]||'?').toUpperCase()}
                  </div>}
            </div>
            <div className="mt-2 text-center text-sm truncate">{ch.name}</div>
            {ch.is_active && (
              <div className="absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100">
                Actif ✓
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  </div>
)}

            {/* Anneau d’actions avec notifications */}
            <div className="pointer-events-none absolute inset-0">
              {positioned.map(a => {
                const showNotif = (a.key === 'messages' && hasNewMessage) || (a.key === 'rp' && hasNewRP)
                return (
                  <button
                    key={a.key}
                    onClick={() => {
                      router.push(a.href)
                      if (a.key === 'messages') setHasNewMessage(false)
                      if (a.key === 'rp') setHasNewRP(false)
                    }}
                    className="pointer-events-auto group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                    style={{
                      left: `calc(50% + var(--ring-radius) * ${a.x})`,
                      top: `calc(50% + var(--ring-radius) * ${a.y})`,
                      width: 'var(--icon-size)',
                      height: 'var(--icon-size)',
                    }}
                    aria-label={a.label}
                  >
                    <div className="relative w-full h-full overflow-hidden rounded-full border border-white/45 bg-white/6 backdrop-blur-sm p-2 transition">
                      <span className={`pointer-events-none absolute inset-0 rounded-full ring-2 ring-transparent group-hover:${a.ring} transition`} />
                      <span className={`pointer-events-none absolute -inset-2 rounded-full opacity-0 group-hover:opacity-100 blur-xl ${a.glow} transition`} />
                      <Image
  src={a.icon}
  alt=""
  fill
  sizes="140px"
  className={
    a.key === 'randomvava'
      ? 'rounded-full object-cover scale-[0.82] drop-shadow'
      : 'object-contain drop-shadow'
  }
/>
                      {showNotif && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white"></span>
                      )}
                    </div>
                    <span style={guest?{opacity:1}:undefined} className="absolute left-1/2 top-[calc(100%+6px)] -translate-x-1/2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[11px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition whitespace-nowrap">
                      {a.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

    </main>
  )
}
