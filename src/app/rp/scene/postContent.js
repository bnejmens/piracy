import DOMPurify from 'isomorphic-dompurify'
import { bbcodeToHtml } from './bbcode.mjs'

 // Autoriser uniquement les iframes de Youtube/Vimeo (et durcir leurs attributs)
 const IFRAME_HOST_OK = /(^|\.)((youtube\.com)|(youtube-nocookie\.com)|(youtu\.be)|(player\.vimeo\.com))$/i;
 DOMPurify.addHook('uponSanitizeElement', (node, data) => {
   if (data.tagName === 'iframe') {
     const src = node.getAttribute('src') || '';
     let hostOk = false;
     try {
       const u = new URL(src, 'https://x');
       hostOk = IFRAME_HOST_OK.test(u.hostname);
     } catch {}
     if (!hostOk) {
       node.parentNode && node.parentNode.removeChild(node);
       return;
     }
     node.setAttribute('loading', 'lazy');
     node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
     node.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
     node.setAttribute('frameborder', '0');
     node.setAttribute('allowfullscreen', '');
     // largeur responsive gérée en CSS; on n'impose pas width/height ici
   }
 });

 const ALLOWED_TAGS = ['a','b','strong','i','em','u','s','blockquote','pre','code','span','div','ul','ol','li','br','hr','img','h2','p','iframe']
 const ALLOWED_ATTR = [
   'href','target','rel','style','src','alt','title','width','height',
   // iframe
   'allow','allowfullscreen','frameborder','referrerpolicy','loading'
 ];

export function sanitizePost(html) {
  return DOMPurify.sanitize(html || '', {
    ALLOWED_TAGS, ALLOWED_ATTR, ADD_TAGS: ['iframe'],
    ADD_ATTR: ['allow','allowfullscreen','frameborder','referrerpolicy','loading']
  })
}

export function formatPost(raw) {
  return sanitizePost(bbcodeToHtml(raw))
}
