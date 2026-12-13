const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try {
  const page=await browser.newPage()
  await page.route('https://fixture.invalid/**',route=>{
   const url=new URL(route.request().url())
   const paths={'/media.mjs':'src/lib/media.mjs','/optimizeAvatar.js':'src/lib/optimizeAvatar.js'}
   const file=paths[url.pathname]
   return route.fulfill({contentType:file?'text/javascript':'text/html',body:file?fs.readFileSync(file,'utf8'):'<title>Media tests</title>'})
  })
  await page.goto('https://fixture.invalid/')
  const result=await page.evaluate(async()=>{
    const {optimizeAvatar}=await import('/optimizeAvatar.js')
    const {storePortrait}=await import('/media.mjs')
    const canvas=document.createElement('canvas')
    canvas.width=1600
    canvas.height=800
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='red'
    ctx.fillRect(400,200,800,400)
    const file=async type=>new File([await new Promise(r=>canvas.toBlob(r,type))],'source',{type})
    const png=await file('image/png')
    const output=await optimizeAvatar(png)
    const bitmap=await createImageBitmap(output.file)
    const target=document.createElement('canvas').getContext('2d')
    target.drawImage(bitmap,0,0)
    const webp=await file('image/webp')
    const generic=await optimizeAvatar(new File([webp],'test.webp',{type:'application/octet-stream'}))
    const jpeg=await optimizeAvatar(await file('image/jpeg'))
    const gif=new File([Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='),c=>c.charCodeAt(0))],'test.gif',{type:'image/gif'})
    const same=(await optimizeAvatar(gif)).file===gif
    let blocked=0
    for(const bad of [new File(['<svg/>'],'fake.jpg',{type:'image/jpeg'}),new File([],'empty.png'),new File([gif,new Uint8Array(3145728)],'too-big.gif')]){
      try{await optimizeAvatar(bad)}catch{blocked++}
    }
    const calls=[]
    const bucket={upload:async(path,f,opts)=>{calls.push(opts.upsert);return {error:null}},getPublicUrl:()=>({data:{publicUrl:'ok'}})}
    await storePortrait({storage:{from:()=>bucket}},'test.webp',output,url=>calls.push(url))
    return {width:bitmap.width,height:bitmap.height,alpha:target.getImageData(0,0,1,1).data[3],same,blocked,calls,
      jpg:jpeg.extension,webp:generic.extension,bytes:[png.size,output.file.size]}
  })
  assert.deepEqual([result.width,result.height,result.alpha,result.same,result.blocked,result.webp,result.jpg],[512,256,0,true,3,'webp','webp'])
  assert.deepEqual(result.calls,[false,'ok'])
  console.log(result)
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
