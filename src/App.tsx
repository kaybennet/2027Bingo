import { Link, Navigate, Route, Routes } from 'react-router'
import { useLogout, useSession } from './api.ts'
import { Button, Loaded } from './components/ui.tsx'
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
      <Header name={user.name} />
      <main className="mx-auto max-w-[110rem] px-3 pt-1 pb-6 sm:px-6">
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

function Header({ name }: { name: string }) {
  const logout = useLogout()
  return (
    <header className="mx-auto flex max-w-[110rem] items-center justify-between gap-4 px-3 sm:px-6">
      <Link to="/" className="shrink-0 font-bold text-lg">
        2027 Bingo
      </Link>
      <div className="flex min-w-0 items-center gap-4 text-sm">
        <span className="truncate">{name}</span>
        <Button variant="quiet" disabled={logout.isPending} onClick={() => logout.mutate()}>
          Abmelden
        </Button>
      </div>
    </header>
  )
}
