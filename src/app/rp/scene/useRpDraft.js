import { useEffect, useState } from 'react'

export function countWords(source) {
  const prose = source
    .replace(/\[(img|youtube|vimeo)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/\[\/?(?:b|i|u|s|url|size|color|code|quote|h2|hr|ul|ol|li|center|left|right|justify)(?:=[^\]]*)?\]/gi, '')
    .replace(/https?:\/\/[^\s]+/gi, ' ')
  return prose.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu)?.length || 0
}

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
  const [draft, setDraft] = useState(() => read(key, initialText))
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
