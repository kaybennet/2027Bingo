import { useState } from 'react'
import { type CardsData, useCall, useCards } from '../api.ts'
import { ErrorNote, inputClass, Loaded, listClass, PageTitle } from '../components/ui.tsx'
import { dateFormat } from '../standings.ts'

/** Everything in the game once the cards are dealt. The host ticks predictions off here. */
export function Predictions({ isHost }: { isHost: boolean }) {
  const cards = useCards()
  return (
    <section>
      <PageTitle title="Was ist eingetroffen?">
        {isHost
          ? 'Hak eine Vorhersage ab, wenn sie eintrifft. Sie wird auf allen Karten markiert.'
          : 'Der Host hakt ab, was eintrifft. Deine Karte aktualisiert sich von selbst.'}
      </PageTitle>
      <Loaded query={cards}>
        {({ predictions }) => <List predictions={predictions} isHost={isHost} />}
      </Loaded>
    </section>
  )
}

function List({ predictions, isHost }: { predictions: CardsData['predictions']; isHost: boolean }) {
  const [search, setSearch] = useState('')
  const call = useCall()
  const needle = search.trim().toLowerCase()
  const matches = predictions.filter((p) => p.text.toLowerCase().includes(needle))

  return (
    <>
      <input
        type="search"
        aria-label="Vorhersagen durchsuchen"
        placeholder="Suchen"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={`mb-6 ${inputClass}`}
      />
      <ErrorNote error={call.error} />
      {!matches.length && <p>Keine Vorhersage passt zu „{search.trim()}“.</p>}
      <ul className={matches.length ? listClass : ''}>
        {matches.map((p) => {
          const pending = call.isPending && call.variables.id === p.id
          const called = pending ? call.variables.called : p.calledAt !== null
          const body = (
            <span className="min-w-0">
              <span className="wrap-anywhere block font-medium">{p.text}</span>
              <span className="block text-muted text-sm">
                von {p.author}
                {p.calledAt !== null && (
                  <span className="text-dab-text">
                    , eingetroffen am {dateFormat.format(p.calledAt)}
                  </span>
                )}
              </span>
            </span>
          )
          return (
            <li key={p.id}>
              {isHost ? (
                <label className="flex cursor-pointer items-center gap-4 py-3">
                  <input
                    type="checkbox"
                    checked={called}
                    disabled={pending}
                    onChange={(e) => call.mutate({ id: p.id, called: e.target.checked })}
                    className="size-6 shrink-0 accent-dab"
                  />
                  {body}
                </label>
              ) : (
                <div className="py-3">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
