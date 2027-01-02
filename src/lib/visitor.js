export function visitorKey(){
  try{
    const key='always:guest'
    if(!sessionStorage.getItem(key))sessionStorage.setItem(key,crypto.randomUUID())
    return sessionStorage.getItem(key)
  }catch{return 'guest'}
}