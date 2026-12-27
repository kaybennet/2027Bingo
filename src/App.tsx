import { Link, Navigate, Route, Routes } from 'react-router'
import type { Phase } from '../shared/bingo.ts'
import { useLogout, useSession } from './api.ts'
import { Players } from './components/HostPanel.tsx'
import { ThemeToggle } from './components/ThemeToggle.tsx'
import { Button, Loaded } from './components/ui.tsx'
import { Play } from './pages/Play.tsx'
import { Review } from './pages/Review.tsx'
import { Submit } from './pages/Submit.tsx'
import { Welcome } from './pages/Welcome.tsx'

const STEPS: { phase: Phase; label: string }[] = [
  { phase: 'submit', label: 'Predict' },
  { phase: 'review', label: 'Review' },
  { phase: 'play', label: 'Play' },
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

  return (
    <>
      <Header name={user.name} phase={phase} />
      <main className="mx-auto max-w-6xl px-4 py-10">
        {phase === 'play' ? (
          <Routes>
            <Route path="/" element={<Play user={user} />} />
            <Route path="/cards/:userId" element={<Play user={user} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : (
          <div className="grid gap-12 lg:grid-cols-[5fr_3fr]">
            {phase === 'submit' ? <Submit /> : <Review />}
            <Players phase={phase} isHost={user.isHost} />
          </div>
        )}
      </main>
    </>
  )
}

function Header({ name, phase }: { name: string; phase: Phase }) {
  const logout = useLogout()
  return (
    <header className="bg-fill text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
        <Link to="/" className="font-extrabold text-2xl tracking-tight">
          2027 Bingo
        </Link>
        <ol
          aria-label="Game stages"
          className="order-last flex w-full gap-1 sm:order-none sm:w-auto"
        >
          {STEPS.map((step) => (
            <li
              key={step.phase}
              aria-current={step.phase === phase ? 'step' : undefined}
              className="rounded-md px-3 py-1.5 aria-[current=step]:bg-white aria-[current=step]:font-bold aria-[current=step]:text-fill"
            >
              {step.label}
            </li>
          ))}
        </ol>
        <div className="flex items-center">
          <ThemeToggle />
          <span className="ml-2">{name}</span>
          <Button
            variant="quiet"
            className="pl-4 text-white hover:text-white"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Log out
          </Button>
        </div>
      </div>
    </header>
  )
}
