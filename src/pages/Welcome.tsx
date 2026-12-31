import { type FormEvent, useState } from 'react'
import { MAX_PREDICTIONS, type Phase, YEAR } from '../../shared/bingo.ts'
import { useAuth } from '../api.ts'
import { Button, ErrorNote, inputClass } from '../components/ui.tsx'

const STEPS = [
  {
    title: 'Vorhersagen',
    text: `Schreib bis zu ${MAX_PREDICTIONS} Dinge auf, die ${YEAR} passieren könnten.`,
  },
  { title: 'Abstimmen', text: 'Alle entscheiden zusammen, was ins Spiel kommt.' },
  { title: 'Spielen', text: 'Trifft etwas ein, wird es markiert. Fünf in einer Reihe: Bingo!' },
]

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
    <main className="mx-auto grid max-w-4xl content-center gap-10 px-4 py-12 md:min-h-dvh md:grid-cols-2 md:gap-20">
      <div>
        <h1 className="font-bold text-5xl leading-none tracking-tight sm:text-6xl">{YEAR} Bingo</h1>
        <p className="mt-3 text-lg text-muted">Sag es, bevor es passiert.</p>
        <ol className="mt-8 space-y-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span aria-hidden="true" className="w-4 shrink-0 text-muted tabular-nums">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <form onSubmit={submit} className="space-y-4 self-center">
        <h2 className="font-semibold text-xl">{joining ? 'Mitspielen' : 'Anmelden'}</h2>
        {!joinable && (
          <p className="text-muted">Die Karten sind ausgeteilt. Neu mitspielen geht nicht mehr.</p>
        )}
        <label className="block">
          Name
          <input
            name="name"
            required
            maxLength={20}
            autoComplete="username"
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <div>
          <label className="block">
            Passwort
            <input
              name="password"
              type="password"
              required
              minLength={joining ? 8 : undefined}
              autoComplete={joining ? 'new-password' : 'current-password'}
              aria-describedby={joining ? 'password-hint' : undefined}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          {joining && (
            <p id="password-hint" className="mt-1 text-muted text-sm">
              Mindestens 8 Zeichen. Du brauchst es das ganze Jahr.
            </p>
          )}
        </div>
        {joining && inviteRequired && (
          <label className="block">
            Einladungscode
            <input name="inviteCode" required autoComplete="off" className={`mt-1 ${inputClass}`} />
          </label>
        )}
        <ErrorNote error={auth.error} />
        <Button type="submit" disabled={auth.isPending} className="w-full">
          {joining ? 'Mitspielen' : 'Anmelden'}
        </Button>
        {joinable && (
          <Button
            variant="quiet"
            onClick={() => {
              setMode(joining ? 'login' : 'register')
              auth.reset()
            }}
          >
            {joining ? 'Ich habe schon ein Konto' : 'Ich bin neu hier'}
          </Button>
        )}
      </form>
    </main>
  )
}
