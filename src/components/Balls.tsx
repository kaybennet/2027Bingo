import { YEAR } from '../../shared/bingo.ts'

/** One colour per card column, like the balls in a bingo hall. */
const COLORS = ['bg-blue', 'bg-green', 'bg-yellow', 'bg-orange', 'bg-violet']

export function Ball({
  index,
  className,
  children,
}: {
  index: number
  className: string
  children: string
}) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-paper leading-none ${COLORS[index]} ${className}`}
    >
      {children}
    </span>
  )
}

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center font-bold tracking-tight ${large ? 'gap-1.5 text-5xl' : 'gap-0.5 text-lg'}`}
    >
      <span className="sr-only">{YEAR} </span>
      {[...String(YEAR)].map((digit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the digits never change
        <span key={i} aria-hidden="true" className="contents">
          <Ball index={i} className={large ? 'size-12 text-3xl' : 'size-6 text-sm'}>
            {digit}
          </Ball>
        </span>
      ))}
      <span className={large ? 'ml-1.5' : 'ml-1'}>Bingo</span>
    </span>
  )
}
