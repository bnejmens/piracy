export function sharedNumber(search) {
  const value = new URLSearchParams(search).get('post')
  return /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value)) ? value : null
}

export function postPath(number) {
  return '/rp/scene?post=' + number
}

export function afterLogin(search) {
  const number = sharedNumber(search)
  return number ? postPath(number) : '/dashboard'
}

// Count visible predecessors, using the same tie-breaker as the scene and reader.
export async function pageOf(client, target, pageSize) {
  const { count, error } = await client.from('rp_posts')
    .select('id', { head: true, count: 'exact' })
    .eq('topic_id', target.topic_id)
    .or(`created_at.lt.${target.created_at},and(created_at.eq.${target.created_at},id.lt.${target.id})`)
  if (error) throw error
  return 1 + Math.floor(count / pageSize)
}
