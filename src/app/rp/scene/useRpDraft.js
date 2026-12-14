import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export { countWords } from './words.mjs'

// One mounted editor per account, character and topic. Keep a session fallback
// when persistent storage is blocked or full.
const pending = new Map()
function read(key, initialText) {
  if (pending.has(key)) return pending.get(key)
  try {
    const value = localStorage.getItem(key) || ''
    return { value: value || initialText, saved: value, status: value ? 'Brouillon restauré' : '' }
  } catch {
    return { value: initialText, saved: '', error: 'Stockage indisponible sur cet appareil' }
  }
}

export function useRpDraft(key, initialText = '') {
  // The initial markup must be identical on the server and in the browser.
  // Read local drafts before paint, once per mounted draft identity.
  const source = useRef(initialText)
  const [draft, setDraft] = useState({ value: initialText, saved: '', status: '' })
  useLayoutEffect(() => {
    setDraft(read(key, source.current))
  }, [key])
  useEffect(() => {
    function sync(event) {
      if (event.key !== key || pending.has(key)) return
      setDraft(old => old.value === (event.newValue || '') ? old :
        old.value ? { ...old, error: 'Brouillon modifié ailleurs. Copie ton texte avant de quitter.' } : read(key, initialText))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, initialText])

  function save(value) {
    const next = { value, saved: draft.saved }
    try {
      if ((localStorage.getItem(key) || '') !== draft.saved) {
        next.error = 'Conflit entre onglets. Copie ton texte avant de quitter.'
      } else {
        if (value) localStorage.setItem(key, value)
        else localStorage.removeItem(key)
        next.saved = value
        next.status = value ? 'Brouillon enregistré sur cet appareil' : ''
      }
    } catch {
      next.error = 'Enregistrement impossible. Copie ton texte avant de quitter.'
    }
    if (next.error && value) pending.set(key, next)
    else pending.delete(key)
    setDraft(next)
  }
  return { draft, save }
}
