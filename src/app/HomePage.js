'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { afterLogin } from '@/lib/postLinks.mjs'
import AlwaysLoginHeading from '@/components/AlwaysLoginHeading'
import { supabase, invalidReturn, recoveryReturn, recoveryUser } from '@/lib/supabaseClient'
import { authMessage, callback, connect, register, reset, validEmail, validHandle } from '@/lib/account.mjs'

const field = 'w-full mb-4 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-cyan-300/60'
const primary = 'flex-1 rounded-lg bg-cyan-300 text-slate-900 font-medium py-2 hover:bg-cyan-200 transition disabled:opacity-60'
const secondary = 'flex-1 rounded-lg bg-slate-800/80 border border-white/15 py-2 hover:bg-slate-800 transition'

export default function HomePage({ alternate = false }) {
  const router = useRouter()
  const [mode, setMode] = useState('checking')
  const [id, setId] = useState('')
  const [pseudo, setPseudo] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [shown, setShown] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const recovery = useRef(null)
  const login = mode === 'login'
  const signup = mode === 'signup'
  const forgot = mode === 'forgot'
  const change = mode === 'change'

  useEffect(() => {
    let active = true
    let timer
    function accept(uid) {
      if (!active || !uid || recovery.current) return
      clearTimeout(timer)
      recovery.current = uid
      setError('')
      setMode('change')
    }
    function expired() {
      if (!active || recovery.current) return
      setMode('login')
      setError('Lien expiré ou invalide. Demande un nouveau lien si nécessaire.')
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') accept(session?.user?.id)
    })
    async function init() {
      if (invalidReturn) return expired()
      const {data,error} = await supabase.auth.getSession()
      if (!active) return
      if (recoveryReturn) {
        if (recoveryUser()) accept(recoveryUser())
        else if (!recovery.current) timer = setTimeout(expired, 3000)
        return
      }
      if (!error && data.session) router.replace(afterLogin(window.location.search))
      else setMode(window.location.hash === '#inscription' ? 'signup' : 'login')
    }
    init().catch(() => { if (active) setMode('login') })
    return () => { active = false; clearTimeout(timer); subscription.unsubscribe() }
  }, [router])

  function switchTo(next) {
    setError('')
    setPassword('')
    setConfirm('')
    setShown(false)
    if (!id.includes('@')) setId('')
    setMode(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    const name = id.trim()
    if (!change && !(validEmail(name) || (login && validHandle(name)))) {
      return setError(login ? 'Indique ton email ou ton pseudo de compte.' : 'Vérifie ton adresse email.')
    }
    if (signup && pseudo.trim() && !validHandle(pseudo.trim())) return setError('Pseudo de compte de 2 à 64 caractères, sans @.')
    if ((signup || change) && password.length < 8) return setError('Utilise au moins 8 caractères.')
    if ((signup || change) && password !== confirm) return setError('Les deux mots de passe sont différents.')
    lock.current = true
    setBusy(true)
    setError('')
    try {
      if (forgot) {
        const {error} = await supabase.auth.resetPasswordForEmail(name.toLowerCase(), {redirectTo:callback})
        if (error && error.status !== 400 && error.status !== 422) throw error
        switchTo('sent')
      } else if (change) {
        const result = await reset(supabase, recovery.current, password)
        if (result.expired) {
          switchTo('forgot')
          setError('Lien expiré. Demande un nouveau lien.')
          return
        }
        if (result.error) throw result.error
        recovery.current = null
        switchTo('done')
      } else if (signup) {
        const result = await register(supabase, name, password, pseudo)
        if (result.error) throw result.error
        router.replace(result.path === '/dashboard' ? afterLogin(window.location.search) : result.path)
      } else {
        const {error} = await connect(supabase, name, password)
        if (error) throw error
        router.replace(afterLogin(window.location.search))
      }
    } catch (e) {
      setError(authMessage(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden">
      {/* Fond servi directement par le navigateur, sans optimisation Next.js */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: 'url("/images/crimson-bg.png")' }}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-b from-slate-950/60 via-slate-900/40 to-slate-950/70" />

      {/* CONTENU AU PREMIER PLAN */}
      <div className="relative z-20 flex flex-1 items-center justify-center px-3 py-6 sm:p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xl shadow-[0_20px_80px_rgba(0,0,0,0.5)] ring-1 ring-white/10">
          {/* Lueur haute */}
          <div className="pointer-events-none h-1 rounded-t-2xl bg-cyan-300/60" />

          <div className="p-4 text-slate-100 sm:p-8">
            <AlwaysLoginHeading centered={alternate} />
            <nav aria-label="Découvrir Always" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-amber-100 min-[400px]:flex min-[400px]:flex-wrap">
              <a className="hover:underline" href="/wiki">Wiki &amp; Lore</a>
              <a className="hover:underline" href="/univers">Univers</a>
              <a className="hover:underline" href="/rejoindre">Premiers pas</a>
              <a className="hover:underline" href="https://discord.gg/u4TaQnaq5q" target="_blank" rel="noopener noreferrer">
                Discord<span className="sr-only"> (nouvel onglet)</span>
              </a>
            </nav>
            {mode === 'login' && <a href="/visite" className="my-4 flex items-center justify-between rounded-xl border border-amber-100/35 bg-cover bg-center px-4 py-4 font-serif text-lg text-amber-50 hover:border-amber-100" style={{backgroundImage:'linear-gradient(90deg,#140c22ef,#27183466),url(/images/dashboard-window.webp)'}}>Visiter le forum sans compte <span aria-hidden="true">→</span></a>}
            {mode === 'checking' ? <p role="status">Vérification de la connexion…</p>
              : mode === 'sent' || mode === 'done' ? (
                <div className="space-y-5 text-center" role="status">
                  <p>{mode === 'sent' ? 'Si un compte est associé à cette adresse, tu recevras un lien de réinitialisation. Pense à vérifier tes indésirables.' : 'Ton mot de passe a été modifié.'}</p>
                  <button className={primary + ' px-5'} onClick={() => mode === 'done' ? router.replace(afterLogin(window.location.search)) : switchTo('login')}>
                    {mode === 'done' ? 'Accéder au forum' : 'Retour à la connexion'}
                  </button>
                </div>
              ) : (
                <form onSubmit={submit} aria-busy={busy}>
                  <fieldset disabled={busy} className="min-w-0">
                    {!login && <h2 className="mb-4 text-center text-lg">{signup ? 'Créer un compte' : forgot ? 'Mot de passe oublié' : 'Nouveau mot de passe'}</h2>}
                    {error && <p role="alert" className="mb-4 rounded-md bg-red-500/20 border border-red-500/40 px-3 py-2 text-red-100">{error}</p>}
                    {signup && <>
                      <p className="mb-3 text-sm text-slate-200">Un seul compte suffit pour jouer plusieurs personnages. Pour en ajouter un, connecte-toi à ton compte existant.</p>
                      <label htmlFor="account-pseudo">Pseudo de compte (facultatif, selon disponibilité)</label>
                      <input id="account-pseudo" className={field} value={pseudo} autoComplete="nickname" maxLength={64} onChange={e => setPseudo(e.target.value)} />
                    </>}
                    {!change && <>
                      <label className="block text-sm mb-1" htmlFor="account-id">{login ? 'Email ou pseudo de compte' : 'Email'}</label>
                      <input required id="account-id" className={field} type={login ? 'text' : 'email'} autoCapitalize="none" autoCorrect="off" autoComplete={login ? 'username' : 'email'} placeholder="votre@email.fr" value={id} onChange={e => setId(e.target.value)} />
                    </>}
                    {!forgot && <>
                      <div className="flex items-center justify-between mb-1 text-sm">
                        <label htmlFor="account-password">{change ? 'Nouveau mot de passe' : 'Mot de passe'}</label>
                        <button type="button" className="text-xs text-cyan-100 hover:underline" onClick={() => setShown(!shown)}>{shown ? 'Masquer' : 'Afficher'}</button>
                      </div>
                      <input required id="account-password" type={shown ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={field} />
                      {!login && <>
                        <label htmlFor="account-confirm" className="block text-sm mb-1">Confirmer le mot de passe</label>
                        <input required id="account-confirm" type={shown ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className={field} />
                      </>}
                    </>}
                    <div className="flex gap-3">
                      <button className={primary} type="submit">{busy ? 'En cours…' : login ? 'Se connecter' : signup ? 'Créer mon compte' : forgot ? 'Envoyer le lien' : 'Enregistrer'}</button>
                      {login && <button className={secondary} type="button" onClick={() => switchTo('signup')}>S’inscrire</button>}
                    </div>
                    {!change && <button className="block mx-auto mt-3 text-xs text-slate-200 hover:underline" type="button" onClick={() => switchTo(login ? 'forgot' : 'login')}>
                      {login ? 'Mot de passe oublié ?' : 'Retour à la connexion'}
                    </button>}
                  </fieldset>
                </form>
              )}
          </div>
        </div>
      </div>
    </main>
  )
}
