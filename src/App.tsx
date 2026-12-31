import { Link, Navigate, Route, Routes } from 'react-router'
import { useLogout, useSession } from './api.ts'
import { Avatar, Button, Loaded, Stripe } from './components/ui.tsx'
import { Play } from './pages/Play.tsx'
import { Prepare } from './pages/Prepare.tsx'
import { Welcome } from './pages/Welcome.tsx'

export function App() {
  const session = useSession()
  if (!session.data) {
    return (
      <main className="mx-auto max-w-2xl px-4">
        <Loaded query={session}>{() => null}</Loaded>
      </main>
    )
  }
  const { user, phase, inviteRequired } = session.data
  if (!user) return <Welcome phase={phase} inviteRequired={inviteRequired} />

  const dealt = phase === 'play'
  return (
    <>
      <Header id={user.id} name={user.name} />
      <main className="mx-auto max-w-[110rem] px-4 pt-6 pb-16 sm:px-8 sm:pt-8">
        <Routes>
          <Route
            path="/"
            element={
              dealt ? (
                <Play user={user} />
              ) : (
                <Prepare open={phase === 'submit'} isHost={user.isHost} />
              )
            }
          />
          {dealt && <Route path="/cards/:userId" element={<Play user={user} />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

function Header({ id, name }: { id: number; name: string }) {
  const logout = useLogout()
  return (
    <header className="bg-surface">
      <div className="mx-auto flex max-w-[110rem] items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <Link to="/" className="shrink-0 font-bold text-xl leading-none sm:text-3xl">
          2027 Bingo
        </Link>
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar id={id} name={name} />
            <span className="truncate font-semibold sm:text-xl">{name}</span>
          </div>
          <Button
            variant="outline"
            className="shrink-0 text-sm max-sm:px-3 sm:text-base"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Abmelden
          </Button>
        </div>
      </div>
      <Stripe className="h-1" />
    </header>
  )
}
