// src/app/auth/page.js
'use client';

import { useEffect, useState } from 'react';
import AlwaysLoginHeading from "@/components/AlwaysLoginHeading"
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabaseClient';

export default function AuthPage() {
  const router = useRouter();

  // Bascule d'affichage
  const [isSignup, setIsSignup] = useState(false);

  // Connexion
  const [identifier, setIdentifier] = useState(''); // email
  const [loginPassword, setLoginPassword] = useState('');

  // Inscription
  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');

  // UI
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  // Restaure la session existante après fermeture/réouverture du navigateur.
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active && session) {
          router.replace('/dashboard');
          return;
        }
      } catch (error) {
        console.error('Session restore error:', error);
      } finally {
        if (active) setCheckingSession(false);
      }
    };

    restoreSession();
    return () => { active = false; };
  }, [router]);

  // -------- actions --------
  const handleLogin = async () => {
    try {
      setErrorMsg('');
      setLoading(true);

      if (!identifier?.trim()) throw new Error('Identifiant requis');
      if (!loginPassword) throw new Error('Mot de passe requis');

      const emailToUse = identifier.trim().toLowerCase();
      if (!emailToUse.includes('@')) throw new Error('Utilise ton adresse email pour te connecter.');

      const { error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password: loginPassword,
      });
      if (error) throw error;


      router.push('/dashboard');
    } catch (e) {
      console.error('Login error:', e);
      setErrorMsg(e.message || 'Connexion impossible');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    try {
      setErrorMsg('');
      setLoading(true);

      // Validation côté client
      const p = (pseudo || '').trim();
      const em = (email || '').trim().toLowerCase();

      if (p.length < 3) throw new Error('Pseudo trop court (min 3 caractères)');
      if (!em.includes('@')) throw new Error('Email invalide');
      if (signupPassword.length < 8) throw new Error('Mot de passe trop court (min 8)');

      // Inscription Auth
      const { data: signupData, error: signErr } = await supabase.auth.signUp({
        email: em,
        password: signupPassword,
        options: {
          data: { pseudo: p, username: p }, // compat + trigger
        },
      });
      if (signErr) throw signErr;

      // Auth crée le profil. Ne jamais transmettre son email à la table publique.
      if (signupData.session && signupData.user) {
        const { error: profileErr } = await supabase.from('profiles')
          .update({ pseudo: p }).eq('user_id', signupData.user.id);
        if (profileErr) throw profileErr;
      }

      // Redirection après succès (ou direct /dashboard si tu ne valides pas l’email)
      router.push('/verification-email');
    } catch (e) {
      console.error('Signup error:', e);
      setErrorMsg(e.message || 'Inscription impossible');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden">
      {/* Fond direct, identique à la page d'accueil */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: 'url("/images/crimson-bg.png")' }}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-b from-slate-950/60 via-slate-900/40 to-slate-950/70" />

      {/* Carte */}
      <div className="relative z-20 flex flex-1 items-center justify-center px-3 py-6 sm:p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xl ring-1 ring-white/10 shadow-[0_20px_80px_rgba(0,0,0,.45)]">
          <div className="pointer-events-none h-1 rounded-t-2xl bg-cyan-300/60" />
         
<div className="p-4 text-slate-100 sm:p-8">

  <AlwaysLoginHeading centered />

  {/* ONGLETS CONNEXION / INSCRIPTION */}
  <div className="flex justify-center gap-2 mb-6">

              <button
                onClick={() => setIsSignup(false)}
                className={`rounded-full px-3 py-1.5 text-sm border ${!isSignup ? 'bg-white/20 border-white/40' : 'bg-white/10 border-white/20 hover:bg-white/15'}`}
              >
                Connexion
              </button>
              <button
                onClick={() => setIsSignup(true)}
                className={`rounded-full px-3 py-1.5 text-sm border ${isSignup ? 'bg-white/20 border-white/40' : 'bg-white/10 border-white/20 hover:bg-white/15'}`}
              >
                Inscription
              </button>
            </div>

            {checkingSession ? (
              <p className="text-center text-sm text-slate-200/80">Vérification de la connexion…</p>
            ) : (
              <>
            {errorMsg && (
              <p className="mb-4 rounded-md bg-red-500/20 border border-red-500/40 px-3 py-2 text-red-100">
                {errorMsg}
              </p>
            )}

            {!isSignup ? (
              // ===== Connexion =====
              <>
                <label className="block text-sm mb-1">Adresse email</label>
                <input
                  type="email"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="vous@mail.fr"
                  className="w-full mb-4 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-cyan-300/60"
                />

                <label className="block text-sm mb-1">Mot de passe</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full mb-6 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-cyan-300/60"
                />

                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="w-full rounded-lg bg-cyan-300 text-slate-900 font-medium py-2 hover:bg-cyan-200 disabled:opacity-50"
                >
                  Se connecter
                </button>
              </>
            ) : (
              // ===== Inscription =====
              <>
                <label className="block text-sm mb-1">Pseudo</label>
                <input
                  type="text"
                  value={pseudo}
                  onChange={e => setPseudo(e.target.value)}
                  placeholder="ex: Moonlight"
                  className="w-full mb-4 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-amber-300/50"
                />

                <label className="block text-sm mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="vous@mail.fr"
                  className="w-full mb-4 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-amber-300/50"
                />

                <label className="block text-sm mb-1">Mot de passe</label>
                <input
                  type="password"
                  value={signupPassword}
                  onChange={e => setSignupPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full mb-6 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-slate-100 placeholder-white/60 outline-none focus:ring-2 focus:ring-amber-300/50"
                />

                <button
                  onClick={handleSignup}
                  disabled={loading}
                  className="w-full rounded-lg bg-amber-300 text-slate-900 font-medium py-2 hover:bg-amber-200 disabled:opacity-50"
                >
                  S’inscrire
                </button>
              </>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
