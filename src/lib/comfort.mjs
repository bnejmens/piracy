export function scopedKey(type, ...ids) {
  return ids.every(Boolean) ? ['always', 'comfort', type, ...ids].join(':') : null
}

export function recall(key, temporary = false) {
  if (!key) return null
  try {
    const store = temporary ? window.sessionStorage : window.localStorage
    return JSON.parse(store.getItem(key))
  } catch { return null }
}

export function keep(key, value, temporary = false) {
  if (!key) return false
  try {
    const store = temporary ? window.sessionStorage : window.localStorage
    if (value == null || value === '') store.removeItem(key)
    else store.setItem(key, JSON.stringify(value))
    return true
  } catch { return false }
}

export function readerOptions(value) {
  return {
    size: [17,19,21,23,25,27].includes(value?.size) ? value.size : 19,
    width: [43,48,55,68].includes(value?.width) ? value.width : 48,
    spacing: [1.55,1.65,1.85,2.15].includes(value?.spacing) ? value.spacing : 1.65,
    font: value?.font === 'sans' ? 'sans' : 'serif',
    align: value?.align === 'left' ? 'left' : 'justify',
  }
}

export function currentPassage(root) {
  const edge = root.getBoundingClientRect().top + 20
  const articles = [...root.querySelectorAll('article[data-passage]')]
  const node = articles.find(item => item.getBoundingClientRect().bottom > edge) || articles.at(-1)
  if (!node) return null
  const rect = node.getBoundingClientRect()
  return {id:node.dataset.passage, fraction:Math.max(0,Math.min(1,(edge-rect.top)/Math.max(1,rect.height)))}
}
