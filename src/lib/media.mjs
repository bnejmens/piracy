export const imageAccept = 'image/jpeg,image/png,image/webp,image/gif,image/avif'
const MB = 1024 * 1024

// Identify WebP even when the file picker supplies an empty or generic MIME.
export async function inspectImage(file, kind) {
  if (!(file instanceof File) || !file.size) throw new Error('Choisis une image non vide.')
  if (file.size > 20 * MB) throw new Error('Image de plus de 20 Mo avant optimisation.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(bytes.buffer)
  const tag = i => String.fromCharCode(...bytes.subarray(i,i+4))
  let type, animated = false
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) type='image/jpeg'
  else if (bytes.length>=8 && view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a) {
    type='image/png'
    for(let i=8;i+12<=bytes.length;i+=12+view.getUint32(i)) {
      if(tag(i+4)==='acTL') animated=true
      if(tag(i+4)==='IDAT') break
    }
  } else if (tag(0)==='RIFF' && tag(8)==='WEBP') {
    type='image/webp'
    animated=tag(12)==='VP8X' && !!(bytes[20]&2)
  } else if(tag(0)==='GIF8') {
    type='image/gif'
    animated=true
  } else if(tag(4)==='ftyp') {
    const brands=[]
    for(let i=8;i<Math.min(view.getUint32(0),bytes.length,256);i+=4) brands.push(tag(i))
    if(brands.includes('avif') || brands.includes('avis')) type='image/avif'
    animated=brands.includes('avis')
  }
  if(!type) throw new Error('Format non reconnu. Utilise JPEG, PNG, WebP, GIF ou AVIF.')
  const normalized = file.type===type ? file : new File([file],file.name,{type})
  const limit = kind==='companions' ? 5*MB : 3*MB
  if(animated && file.size>limit) throw new Error('Animation trop lourde (maximum '+limit/MB+' Mo).')
  return {file:normalized,animated,limit}
}

export async function storePortrait(client, path, prepared, persist) {
  const bucket=client.storage.from('avatars')
  const {error}=await bucket.upload(path,prepared.file,{
    upsert:false, contentType:prepared.file.type, cacheControl:'31536000',
  })
  if(error) throw error
  const url=bucket.getPublicUrl(path).data?.publicUrl
  if(!url) throw new Error('URL de l’image indisponible.')
  // A dropped response may still mean a committed record. Never delete on an ambiguous error.
  await persist(url)
  return url
}
