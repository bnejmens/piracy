import { renderImage } from './imageMarkup.mjs'

// Always pass through sanitizePost before rendering.
export function bbcodeToHtml(src) {
  if (!src) return ''
  // 3.a) Capturer les iframes « bruts » collés par l’utilisateur (YouTube/Vimeo only)
  let s = src.replace(/<iframe([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/iframe>/gi,
   (_, pre, url, post) => {
     const attrs = `${pre} ${post}`.toLowerCase();
     const w = (attrs.match(/\bwidth=["']?(\d{2,4})["']?/)||[])[1];
     const h = (attrs.match(/\bheight=["']?(\d{2,4})["']?/)||[])[1];
     const opts = [
       w ? `width=${w}` : null,
       h ? `height=${h}` : null
     ].filter(Boolean).join(' ');
     if (/youtube|youtu\.be|youtube-nocookie/i.test(url)) return `[youtube ${opts}]${url}[/youtube]`.trim();
     if (/vimeo\.com/i.test(url)) return `[vimeo ${opts}]${url}[/vimeo]`.trim();
     return '';
   }
 );
  // 3.b) Échapper le reste normalement
  s = s.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  s = s.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>')
  s = s.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>')
  s = s.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>')
  s = s.replace(/\[s\]([\s\S]*?)\[\/s\]/gi, '<s>$1</s>')
  s = s.replace(/\[h2\]([\s\S]*?)\[\/h2\]/gi, '<h2>$1</h2>')
  s = s.replace(/\[hr\]/gi, '<hr/>')
  s = s.replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, '<blockquote>$1</blockquote>')
  s = s.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, '<pre><code>$1</code></pre>')
  s = s.replace(/\[color=([#a-z0-9]+)\]([\s\S]*?)\[\/color\]/gi, '<span style="color:$1">$2</span>')
  s = s.replace(/\[size=(\d{1,2})\]([\s\S]*?)\[\/size\]/gi, (_, n, inner) => `<span style="font-size:${Math.max(10,Math.min(+n,48))}px">${inner}</span>`)
  s = s.replace(/\[center\]([\s\S]*?)\[\/center\]/gi, '<div style="text-align:center">$1</div>')
  s = s.replace(/\[left\]([\s\S]*?)\[\/left\]/gi,   '<div style="text-align:left">$1</div>')
  s = s.replace(/\[right\]([\s\S]*?)\[\/right\]/gi, '<div style="text-align:right">$1</div>')
  s = s.replace(/\[ul\]([\s\S]*?)\[\/ul\]/gi, (_, body) => `<ul>${body.replace(/\[li\]([\s\S]*?)\[\/li\]/gi,'<li>$1</li>')}</ul>`)
  s = s.replace(/\[ol\]([\s\S]*?)\[\/ol\]/gi, (_, body) => `<ol>${body.replace(/\[li\]([\s\S]*?)\[\/li\]/gi,'<li>$1</li>')}</ol>`)
  s = s.replace(/\[url=(https?:\/\/[^\]]+)\]([\s\S]*?)\[\/url\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>')
 // Si un [youtube]/[vimeo] est entouré par [center], convertir en option align=center
 s = s.replace(/\[center\]\s*(\[youtube[^\]]*\][\s\S]*?\[\/youtube\])\s*\[\/center\]/gi,
   (_, inner) => inner.replace(/\[youtube(\s+[^\]]+)?\]/i, (m, opts='') => `[youtube align=center${opts||''}]`)
 );
 s = s.replace(/\[center\]\s*(\[vimeo[^\]]*\][\s\S]*?\[\/vimeo\])\s*\[\/center\]/gi,
   (_, inner) => inner.replace(/\[vimeo(\s+[^\]]+)?\]/i, (m, opts='') => `[vimeo align=center${opts||''}]`)
 );
  s = s.replace(/\[img(?:\s+([^\]]*))?\](https?:\/\/[^\[\]]+)\[\/img\]/gi, renderImage)
  // 3.c) BBCode YouTube/Vimeo → iframe propre (nocookie pour YouTube)
  s = s.replace(/\[youtube(?:\s+([^\]]+))?\]([\s\S]*?)\[\/youtube\]/gi, (_, opts, raw) => {
    const url = String(raw).trim();
    // Essayer d’extraire l'ID si on nous donne une URL « watch », « youtu.be », etc.
    const m = url.match(/(?:v=|\/embed\/|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{6,})/);
    const id = m ? m[1] : null;
    const src = id ? `https://www.youtube-nocookie.com/embed/${id}` : url;
   // parse options: width=..., height=..., align=left|center|right
   const o = Object.fromEntries(String(opts||'').split(/\s+/).map(kv => kv.split('=').map(x=>x?.trim())).filter(x=>x[0]));
   const w = o.width && /^\d+$/.test(o.width) ? `${o.width}px` : null;
   const h = o.height && /^\d+$/.test(o.height) ? `${o.height}px` : null;
   const align = /^(left|center|right)$/.test(o.align||'') ? o.align : null;
   // 🔧 Inline styles fort priorité (comme pour Vimeo)
   const wrapStyles = [];
   if (w) wrapStyles.push(`width:${w}`);
   if (align === 'center') { wrapStyles.push('margin-left:auto','margin-right:auto'); }
   if (align === 'right')  { wrapStyles.push('margin-left:auto'); }
   const wrapStyle = wrapStyles.join(';');
   const dataAlign = align ? ` data-align="${align}"` : '';
   const dataFixed = (w || h) ? ` data-fixed="true"` : '';
   const iframeStyle = [h ? `height:${h}` : null].filter(Boolean).join(';');
   return `<div class="video-embed"${dataAlign}${dataFixed}${wrapStyle ? ` style="${wrapStyle}"` : ''}><iframe src="${src}" title="YouTube video player"${iframeStyle ? ` style="${iframeStyle}"` : ''}></iframe></div>`;
  });
  s = s.replace(/\[vimeo(?:\s+([^\]]+))?\]([\s\S]*?)\[\/vimeo\]/gi, (_, opts, raw) => {
    const url = String(raw).trim();
    // On accepte directement les URLs player.vimeo.com (sinon l’utilisateur colle l'URL de partage → à convertir côté UX si besoin)
    const o = Object.fromEntries(String(opts||'').split(/\s+/).map(kv => kv.split('=').map(x=>x?.trim())).filter(x=>x[0]));
   const w = o.width && /^\d+$/.test(o.width) ? `${o.width}px` : null;
   const h = o.height && /^\d+$/.test(o.height) ? `${o.height}px` : null;
   const align = /^(left|center|right)$/.test(o.align||'') ? o.align : null;
   // style inline prioritaire (évite les overrides de .prose)
  const wrapStyles = [];
  if (w) wrapStyles.push(`width:${w}`);
  if (align === 'center') { wrapStyles.push('margin-left:auto','margin-right:auto'); }
  if (align === 'right')  { wrapStyles.push('margin-left:auto'); }
  const wrapStyle = wrapStyles.join(';');
  const dataAlign = align ? ` data-align="${align}"` : '';
   const dataFixed = (w || h) ? ` data-fixed="true"` : '';
   const iframeStyle = [h ? `height:${h}` : null].filter(Boolean).join(';');
   return `<div class="video-embed"${dataAlign}${dataFixed}${wrapStyle ? ` style="${wrapStyle}"` : ''}><iframe src="${url}" title="Vimeo player"${iframeStyle ? ` style="${iframeStyle}"` : ''}></iframe></div>`;
  });
  s = s.replace(/\r?\n/g, '<br/>')
  return s
}
