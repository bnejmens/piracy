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
