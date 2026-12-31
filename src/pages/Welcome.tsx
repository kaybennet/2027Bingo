import { type FormEvent, useState } from 'react'
import { type Phase, YEAR } from '../../shared/bingo.ts'
import { useAuth } from '../api.ts'
import { Stamp } from '../components/BingoCard.tsx'
import { Button, ErrorNote, inputClass } from '../components/ui.tsx'

/** Each digit of the year gets its own colour. */
const DIGITS = ['text-sky', 'text-sun', 'text-lilac', 'text-mint']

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
    <main className="mx-auto grid min-h-dvh max-w-xs content-center px-4 py-6">
      <h1 className="font-bold text-3xl leading-none">
        <span className="sr-only">{YEAR} Bingo</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          {[...String(YEAR)].map((digit, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: the digits never move
              key={i}
              className="relative grid size-10 place-items-center text-paper"
            >
              <Stamp turn={i} className={DIGITS[i % DIGITS.length] ?? ''} />
              <span className="relative">{digit}</span>
            </span>
          ))}
          <span className="ml-1.5">Bingo</span>
        </span>
      </h1>
      {!joinable && (
        <p className="mt-2 text-muted">
          Die Karten sind ausgeteilt. Neu mitspielen geht nicht mehr.
        </p>
      )}
      <form onSubmit={submit} className="mt-6 space-y-4">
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
              Mindestens 8 Zeichen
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
            className="w-full text-sm"
            onClick={() => {
              setMode(joining ? 'login' : 'register')
              auth.reset()
            }}
          >
            {joining ? 'Hä, ich hab mich doch schon angemeldet?' : 'Ich bin neu hier 👉👈'}
          </Button>
        )}
      </form>
    </main>
  )
}
