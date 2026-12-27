import { type FormEvent, useState } from 'react'
import { MAX_PREDICTIONS, type Phase, scoreCard } from '../../shared/bingo.ts'
import { useAuth } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { Button, ErrorNote, inputClass } from '../components/ui.tsx'

const EXAMPLES = [
  'Snow at Easter',
  'Someone runs a marathon',
  'A surprise engagement',
  'Phone lost on holiday',
  'New hottest day on record',
  'Someone moves abroad',
  'A band we love reunites',
  'Someone adopts a cat',
  'Total power cut',
  'Dry January fails by the 9th',
  'A comet you can see',
  'Group trip actually happens',
  'Someone goes viral',
  'Broken bone',
  'Coffee hits a silly price',
  'Someone quits their job',
  'Cake disaster',
  'A flight gets cancelled',
  'Sourdough comeback',
  'Someone shaves it all off',
  'New planet announced',
  'Karaoke regret',
  'Someone buys a van',
  'A wedding in the rain',
  'Lottery win over 100',
]
const CALLED = new Set([1, 5, 6, 9, 12, 16, 18, 24])
const cells = EXAMPLES.map((text, id) => ({ id, text, called: CALLED.has(id) }))
const exampleScore = scoreCard(cells.map((c) => (c.called ? 1 : null)))

export function Welcome({ phase, inviteRequired }: { phase: Phase; inviteRequired: boolean }) {
  const joinable = phase !== 'play'
  const [mode, setMode] = useState<'register' | 'login'>(joinable ? 'register' : 'login')
  const auth = useAuth()
  const joining = mode === 'register'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    auth.mutate({
      mode,
      name: String(form.get('name')),
      password: String(form.get('password')),
      ...(joining && inviteRequired && { inviteCode: String(form.get('inviteCode')) }),
    })
  }

  return (
    <main className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 lg:min-h-dvh lg:grid-cols-[2fr_3fr] lg:gap-16">
      <div className="absolute top-2 right-2 text-ink">
        <ThemeToggle />
      </div>
      <div>
        <h1 className="font-extrabold text-5xl text-ink leading-[0.95] tracking-tight sm:text-6xl">
          Call it before it happens
        </h1>
        <p className="mt-5 max-w-prose text-lg">
          Predict up to {MAX_PREDICTIONS} things for 2027. Your friends vote on which ones make the
          cut, then everyone gets a bingo card with 25 of them.
        </p>
        <form onSubmit={submit} className="mt-8 max-w-sm space-y-4">
          <label className="block font-semibold">
            Name
            <input
              name="name"
              required
              maxLength={20}
              autoComplete="username"
              className={`mt-1 font-normal ${inputClass}`}
            />
          </label>
          <label className="block font-semibold">
            Password
            <input
              name="password"
              type="password"
              required
              minLength={joining ? 8 : undefined}
              autoComplete={joining ? 'new-password' : 'current-password'}
              aria-describedby={joining ? 'password-hint' : undefined}
              className={`mt-1 font-normal ${inputClass}`}
            />
          </label>
          {joining && (
            <p id="password-hint" className="text-sm">
              At least 8 characters. You’ll want it all year, so save it somewhere.
            </p>
          )}
          {joining && inviteRequired && (
            <label className="block font-semibold">
              Invite code
              <input
                name="inviteCode"
                required
                autoComplete="off"
                className={`mt-1 font-normal ${inputClass}`}
              />
            </label>
          )}
          <ErrorNote error={auth.error} />
          <Button type="submit" disabled={auth.isPending} className="w-full">
            {joining ? 'Join the game' : 'Log in'}
          </Button>
          {joinable ? (
            <Button
              variant="quiet"
              onClick={() => {
                setMode(joining ? 'login' : 'register')
                auth.reset()
              }}
            >
              {joining ? 'I already have an account' : 'I’m new here'}
            </Button>
          ) : (
            <p className="text-sm">The cards are dealt, so new players can’t join.</p>
          )}
        </form>
      </div>
      <figure>
        <BingoCard cells={cells} score={exampleScore} label="Example bingo card" />
        <figcaption className="mt-2 text-sm">An example card. Pink squares came true.</figcaption>
      </figure>
    </main>
  )
}
