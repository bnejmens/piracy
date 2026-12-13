export function countWords(source) {
  const prose = source
    .replace(/\[(img|youtube|vimeo)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/\[\/?(?:b|i|u|s|url|size|color|code|quote|h2|hr|ul|ol|li|center|left|right|justify)(?:=[^\]]*)?\]/gi, '')
    .replace(/https?:\/\/[^\s]+/gi, ' ')
  return prose.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu)?.length || 0
}
