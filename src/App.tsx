import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import type { Phase } from '../shared/bingo.ts'
import { useLogout, useSession } from './api.ts'
import { Logo } from './components/Balls.tsx'
import { Button, Loaded } from './components/ui.tsx'
import { Lobby } from './pages/Lobby.tsx'
import { Play } from './pages/Play.tsx'
import { Predictions } from './pages/Predictions.tsx'
import { Ranking } from './pages/Ranking.tsx'
import { Review } from './pages/Review.tsx'
import { Submit } from './pages/Submit.tsx'
import { Welcome } from './pages/Welcome.tsx'

const HOME: Record<Phase, string> = { submit: '/predict', review: '/review', play: '/play' }
const TABS = [
  { to: '/predict', label: 'Vorhersagen' },
  { to: '/review', label: 'Abstimmen' },
  { to: '/play', label: 'Spielen' },
]
const DEALT_TABS = [
  { to: '/play', label: 'Karte' },
  { to: '/predict', label: 'Vorhersagen' },
  { to: '/ranking', label: 'Rangliste' },
]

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

  const open = phase === 'submit'
  const home = <Route path="*" element={<Navigate to={HOME[phase]} replace />} />
  return (
    <>
      <Header name={user.name} tabs={phase === 'play' ? DEALT_TABS : TABS} />
      <main className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:pt-12">
        {phase === 'play' ? (
          <Routes>
            <Route path="/play" element={<Play userId={user.id} />} />
            <Route path="/cards/:userId" element={<Play userId={user.id} />} />
            <Route path="/predict" element={<Predictions isHost={user.isHost} />} />
            <Route path="/ranking" element={<Ranking user={user} />} />
            {home}
          </Routes>
        ) : (
          <Routes>
            <Route path="/predict" element={<Submit open={open} />} />
            <Route path="/review" element={<Review isHost={user.isHost} />} />
            <Route path="/play" element={<Lobby open={open} isHost={user.isHost} />} />
            {home}
          </Routes>
        )}
      </main>
    </>
  )
}

function Header({ name, tabs }: { name: string; tabs: typeof TABS }) {
  const logout = useLogout()
  const { pathname } = useLocation()
  // Other players' cards are opened from the ranking.
  const current = pathname.startsWith('/cards/') ? '/ranking' : pathname
  return (
    <header className="border-line border-b">
      <div className="mx-auto max-w-2xl px-4 pt-3">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex min-w-0 items-center gap-4 text-sm">
            <span className="truncate">{name}</span>
            <Button variant="quiet" disabled={logout.isPending} onClick={() => logout.mutate()}>
              Abmelden
            </Button>
          </div>
        </div>
        <nav aria-label="Seiten" className="flex gap-6">
          {tabs.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={tab.to === current ? 'page' : undefined}
              className="-mb-px grid min-h-11 place-items-center border-transparent border-b-2 text-muted hover:text-ink aria-[current=page]:border-yellow aria-[current=page]:font-semibold aria-[current=page]:text-ink"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
