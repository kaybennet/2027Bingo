import { type FormEvent, useState } from 'react'
import { CARD_CELLS, MAX_PREDICTIONS, type Phase, scoreCard } from '../../shared/bingo.ts'
import { useAuth } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { Button, ErrorNote, inputClass } from '../components/ui.tsx'

const CALLED = new Set([1, 5, 6, 9, 12, 16, 18, 24])
const cells = Array.from({ length: CARD_CELLS }, (_, id) => ({
  id,
  text: `pred${id + 1}`,
  called: CALLED.has(id),
}))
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
        <h1 className="font-extrabold text-5xl text-ink-deep leading-[0.95] tracking-tight sm:text-6xl">
          Sag es, bevor es passiert
        </h1>
        <p className="mt-5 max-w-prose text-lg text-muted">
          Sag bis zu {MAX_PREDICTIONS} Dinge für 2027 voraus. Deine Freunde stimmen ab, welche ins
          Spiel kommen. Dann bekommen alle eine Bingokarte mit 25 davon.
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
            Passwort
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
            <p id="password-hint" className="text-muted text-sm">
              Mindestens 8 Zeichen. Du brauchst es das ganze Jahr, also speicher es gut ab.
            </p>
          )}
          {joining && inviteRequired && (
            <label className="block font-semibold">
              Einladungscode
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
            {joining ? 'Mitspielen' : 'Anmelden'}
          </Button>
          {joinable ? (
            <Button
              variant="quiet"
              onClick={() => {
                setMode(joining ? 'login' : 'register')
                auth.reset()
              }}
            >
              {joining ? 'Ich habe schon ein Konto' : 'Ich bin neu hier'}
            </Button>
          ) : (
            <p className="text-muted text-sm">
              Die Karten sind ausgeteilt, deshalb kann niemand mehr neu mitspielen.
            </p>
          )}
        </form>
      </div>
      <figure>
        <BingoCard cells={cells} score={exampleScore} label="Beispiel einer Bingokarte" />
        <figcaption className="mt-2 text-muted text-sm">
          Eine Beispielkarte. Rosa Felder sind eingetroffen.
        </figcaption>
      </figure>
    </main>
  )
}
