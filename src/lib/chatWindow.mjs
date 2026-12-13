export const PAGE = 50

// Keep database microseconds. Date.parse would collapse messages sent in the same millisecond.
export function compareMessages(a,b) {
  const ms = Date.parse(a.created_at) - Date.parse(b.created_at)
  if (ms) return ms
  const fraction = s => (s.match(/\.(\d+)/)?.[1] || '').padEnd(6,'0')
  return fraction(a.created_at).localeCompare(fraction(b.created_at)) || a.id.localeCompare(b.id)
}

export function mergeMessages(current, incoming, conversation) {
  const map = new Map()
  for (const row of [...current, ...incoming]) {
    if (row.conversation_id !== conversation) continue
    const old = map.get(row.id)
    if (old?.edited_at && (!row.edited_at || old.edited_at > row.edited_at)) continue
    map.set(row.id,row)
  }
  return [...map.values()].sort(compareMessages)
}

export function messageQuery(client, conversation, cursor, forward = false) {
  const op = forward ? 'gt' : 'lt'
  let query = client.from('messages')
    .select('id,conversation_id,sender_id,sender_character_id,content,created_at,edited_at')
    .eq('conversation_id',conversation)
  if (cursor) {
    const {created_at: stamp,id} = cursor
    query = query.or('created_at.'+op+'.'+stamp+',and(created_at.eq.'+stamp+',id.'+op+'.'+id+')')
  }
  return query.order('created_at',{ascending:forward}).order('id',{ascending:forward}).limit(PAGE+1)
}
