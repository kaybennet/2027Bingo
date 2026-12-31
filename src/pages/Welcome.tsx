import { type FormEvent, useState } from 'react'
import { type Phase, YEAR } from '../../shared/bingo.ts'
import { useAuth } from '../api.ts'
import { Button, ErrorNote, inputClass } from '../components/ui.tsx'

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
    <main className="mx-auto grid min-h-dvh max-w-lg content-center px-4 py-6">
      <h1 className="font-bold text-5xl leading-none sm:text-7xl">{YEAR} Bingo</h1>
      <p className="mt-4 text-muted text-xl">
        {joinable
          ? `Sag voraus, was ${YEAR} passiert.`
          : 'Die Karten sind ausgeteilt. Neu mitspielen geht nicht mehr.'}
      </p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block">
          Name
          <input
            name="name"
            required
            maxLength={20}
            autoComplete="username"
            className={`mt-1 min-h-14 text-xl ${inputClass}`}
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
              className={`mt-1 min-h-14 text-xl ${inputClass}`}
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
            <input
              name="inviteCode"
              required
              autoComplete="off"
              className={`mt-1 min-h-14 text-xl ${inputClass}`}
            />
          </label>
        )}
        <ErrorNote error={auth.error} />
        <Button type="submit" disabled={auth.isPending} className="min-h-14 w-full text-xl">
          {joining ? 'Mitspielen' : 'Anmelden'}
        </Button>
        {joinable && (
          <Button
            variant="quiet"
            className="w-full"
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
