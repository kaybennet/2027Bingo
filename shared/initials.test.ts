import { expect, test } from 'vitest'
import { initials } from './initials.ts'

const of = (...names: string[]) => [
  ...initials(names.map((name, i) => ({ id: i + 1, name }))).values(),
]

test('one letter is enough while it is unique', () => {
  expect(of('Bennet', 'lena', 'Österreich')).toEqual(['B', 'L', 'Ö'])
})

test('names that start alike get two different letters', () => {
  expect(of('Host', 'Player 1', 'Player 2', 'Player 3')).toEqual(['H', 'P1', 'P2', 'P3'])
  expect(of('Jonas', 'Johanna', 'joel', 'Mia')).toEqual(['JO', 'JH', 'JE', 'M'])
  expect(of('A', 'Anna')).toEqual(['A', 'AN'])
})
