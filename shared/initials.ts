/**
 * One letter per player, or two where several names start alike. For names of several words the
 * second one comes from the last word, so "Player 1" becomes P1.
 */
export function initials(players: { id: number; name: string }[]): Map<number, string> {
  const result = new Map<number, string>()
  const letters = players.map(({ id, name }) => {
    const words = name.toLocaleUpperCase('de').trim().split(/\s+/)
    const [first = '?', ...rest] = [...words.join('')]
    const last = words.length > 1 ? [...(words.at(-1) ?? '')] : []
    return { id, first, seconds: [...last, ...rest] }
  })
  const taken = new Set<string>()
  for (const { id, first, seconds } of letters) {
    const unique = letters.filter((other) => other.first === first).length === 1
    const pairs = seconds.map((second) => first + second)
    const text = unique ? first : (pairs.find((pair) => !taken.has(pair)) ?? pairs[0] ?? first)
    taken.add(text)
    result.set(id, text)
  }
  return result
}
