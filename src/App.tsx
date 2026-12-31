import type { ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import type { Phase } from '../shared/bingo.ts'
import { useLogout, useSession } from './api.ts'
import { Players } from './components/HostPanel.tsx'
import { ThemeToggle } from './components/ThemeToggle.tsx'
import { Button, Loaded } from './components/ui.tsx'
import { NotDealt, Play } from './pages/Play.tsx'
import { Review } from './pages/Review.tsx'
import { Submit } from './pages/Submit.tsx'
import { Welcome } from './pages/Welcome.tsx'

const HOME: Record<Phase, string> = { submit: '/predict', review: '/review', play: '/play' }
const TABS = [
  { to: '/predict', label: 'Vorhersagen' },
  { to: '/review', label: 'Abstimmen' },
  { to: '/play', label: 'Spielen' },
]

export function App() {
  const session = useSession()
  if (!session.data) {
    return (
      <main className="mx-auto max-w-6xl px-4">
        <Loaded query={session}>{() => null}</Loaded>
      </main>
    )
  }
  const { user, phase, inviteRequired } = session.data
  if (!user) return <Welcome phase={phase} inviteRequired={inviteRequired} />

  const dealt = phase === 'play'
  const page = (content: ReactNode) =>
    dealt ? (
      content
    ) : (
      <div className="grid gap-12 lg:grid-cols-[5fr_3fr]">
        {content}
        <Players open={phase === 'submit'} isHost={user.isHost} />
      </div>
    )
  const play = dealt ? <Play user={user} /> : page(<NotDealt />)

  return (
    <>
      <Header name={user.name} />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <Routes>
          <Route path="/predict" element={page(<Submit open={phase === 'submit'} />)} />
          <Route path="/review" element={page(<Review open={!dealt} isHost={user.isHost} />)} />
          <Route path="/play" element={play} />
          <Route path="/cards/:userId" element={play} />
          <Route path="*" element={<Navigate to={HOME[phase]} replace />} />
        </Routes>
      </main>
    </>
  )
}

function Header({ name }: { name: string }) {
  const logout = useLogout()
  const { pathname } = useLocation()
  // Other players' cards belong to the Play tab.
  const current = pathname.startsWith('/cards/') ? '/play' : pathname
  return (
    <header className="border-tint border-b-2 bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
        <Link to="/" className="font-extrabold text-2xl tracking-tight">
          2027 Bingo
        </Link>
        <nav aria-label="Seiten" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={tab.to === current ? 'page' : undefined}
              className="grid min-h-11 place-items-center rounded-md px-3 hover:bg-tint aria-[current=page]:bg-fill aria-[current=page]:font-bold aria-[current=page]:text-white"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center">
          <ThemeToggle />
          <span className="ml-2">{name}</span>
          <Button
            variant="quiet"
            className="pl-4"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Abmelden
          </Button>
        </div>
      </div>
    </header>
  )
}
