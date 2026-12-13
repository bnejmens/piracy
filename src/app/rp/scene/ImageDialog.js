import { useLayoutEffect, useRef, useState } from 'react'
import styles from './writer.module.css'

export function imageUrl(value) {
  try {
    const url = new URL(value.trim())
    if (!['http:', 'https:'].includes(url.protocol)) return ''
    return url.href.replaceAll('[', '%5B').replaceAll(']', '%5D').replaceAll("'", '%27')
  } catch { return '' }
}

export function imageCode(src, width, height, round) {
  const options = round ? ' round width=' + (width || height || 160)
    : (width ? ' width=' + width : '') + (height ? ' height=' + height : '')
  return '[img' + options + ']' + src + '[/img]'
}

export function renderImage(original, options = '', source) {
  const src = imageUrl(source)
  if (!src) return original
  let width, height, round = false
  for (const token of options.trim().toLowerCase().split(/\s+/)) {
    if (!token) continue
    if (token === 'round') { round = true; continue }
    const match = /^(width|height)=(auto|[1-9]\d{0,3})$/.exec(token)
    if (!match) return original
    const size = match[2] === 'auto' ? undefined : Number(match[2])
    if (match[1] === 'width') width = size
    else height = size
  }
  let style = 'max-width:100%;'
  if (round) {
    style += 'width:' + (width || height || 160) + 'px;height:auto;aspect-ratio:1/1;object-fit:cover;object-position:center;border-radius:50%;'
  } else if (width && height) {
    style += 'width:' + width + 'px;height:auto;aspect-ratio:' + width + '/' + height + ';'
  } else if (width) {
    style += 'width:' + width + 'px;height:auto;'
  } else if (height) {
    style += 'width:auto;height:' + height + 'px;object-fit:contain;'
  }
  return '<img src="' + src.replaceAll('&', '&amp;').replaceAll('"', '&quot;') + '" alt="" style="' + style + '" />'
}

export default function ImageDialog({ initialUrl, theme, onInsert, onClose }) {
  const dialog = useRef(null)
  const [url, setUrl] = useState(initialUrl)
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [diameter, setDiameter] = useState('')
  const [round, setRound] = useState(false)
  const src = imageUrl(url)
  const code = imageCode(src, round ? diameter : width, round ? '' : height, round)
  useLayoutEffect(() => { dialog.current.showModal() }, [])

  function dimension(label, value, setValue, placeholder = 'Auto') {
    return <label className="grid min-w-0 flex-1 gap-1">{label}
      <input type="text" inputMode="numeric" pattern="[1-9][0-9]{0,3}" maxLength={4}
        title="Saisis entre 1 et 9999 pixels ou laisse vide" placeholder={placeholder}
        value={value} onChange={event => setValue(event.target.value)} />
    </label>
  }

  return (
    <dialog ref={dialog} className={styles.imageDialog} data-theme={theme} aria-labelledby="image-title" onClose={onClose}>
      <form className="grid gap-4 p-5 text-sm" onSubmit={event => {
        event.preventDefault()
        if (!src) return
        dialog.current.close()
        onInsert(code)
      }}>
        <h3 id="image-title" className="font-serif text-xl font-semibold">Insérer une image</h3>
        <label className="grid min-w-0 gap-1">Adresse de l’image
          <input required type="url" placeholder="https://…" value={url} onChange={event => setUrl(event.target.value)} />
        </label>
        {url && !src && <p role="alert">Utilise une adresse HTTP ou HTTPS complète.</p>}
        <div className="flex gap-2" role="group" aria-label="Forme de l’image">
          <button type="button" aria-pressed={!round} onClick={() => setRound(false)}>Format original</button>
          <button type="button" aria-pressed={round} onClick={() => {
            if (!round && !diameter) setDiameter(width || height)
            setRound(true)
          }}>Rond</button>
        </div>
        <div className="flex gap-3">
          {round ? dimension('Diamètre (px)', diameter, setDiameter, '160') : <>
            {dimension('Largeur (px)', width, setWidth)}
            {dimension('Hauteur (px)', height, setHeight)}
          </>}
        </div>
        <p className="text-xs leading-relaxed opacity-85">{round
          ? 'L’image sera recadrée au centre du cercle.'
          : 'Laisse une dimension vide pour conserver les proportions. Deux champs vides gardent la taille d’origine. Deux valeurs imposent les dimensions.'}</p>
        {src && <code className="max-h-20 overflow-auto break-all rounded-lg bg-black/10 p-2 text-xs">{code}</code>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => dialog.current.close()}>Annuler</button>
          <button type="submit" disabled={!src}>Insérer</button>
        </div>
      </form>
    </dialog>
  )
}
