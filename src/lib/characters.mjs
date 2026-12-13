// Callers provide only characters belonging to the current account.
// Keep the server flag authoritative even when older accounts have no profile pointer.
export function activeCharacter(characters, preferredId) {
  const available = (characters || []).filter(c => !c.is_archived)
  return available.find(c => c.is_active) ||
    available.find(c => c.id === preferredId) || available[0] || null
}

export function activateCharacter(client, characterId) {
  if (!characterId) throw new Error('Choisis un personnage.')
  return client.rpc('activate_my_character', { p_character_id: characterId })
}

export function characterDraftKey(account, character, topic) {
  return account && character && topic ? 'always:rp:draft:'+account+':'+character+':'+topic : null
}
