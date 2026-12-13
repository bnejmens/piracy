export function messageSides(messages, preferredRightId) {
  let previousSender = null
  let right = true
  let preferredSide
  const sides = messages.map(message => {
    if (!message.sender_character_id) return null

    const sender = String(message.sender_character_id)
    if (previousSender !== null && previousSender !== sender) right = !right
    previousSender = sender
    if (sender === preferredRightId && preferredSide === undefined) preferredSide = right
    return right
  })

  // Orient the exchange around the active character's first turn, when present.
  return preferredSide === false ? sides.map(side => side === null ? null : !side) : sides
}
