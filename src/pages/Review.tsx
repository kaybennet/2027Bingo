import { useMyPredictions, useReviews, useVote } from '../api.ts'
import { ErrorNote, Loaded, PageTitle } from '../components/ui.tsx'

export function Review({ open }: { open: boolean }) {
  const reviews = useReviews(open)
  const mine = useMyPredictions()
  const vote = useVote()

  return (
    <section>
      <PageTitle title="Which ones make the cut?">
        {open
          ? 'Keep predictions that are fun and easy to judge. Drop vague ones and near-duplicates. A prediction gets in when more people keep it than drop it.'
          : 'The cards are dealt, so voting is over.'}
      </PageTitle>
      {open && (
        <Loaded query={reviews}>
          {(items) => {
            const done = items.filter((item) => item.vote !== null).length
            if (!items.length) return <p>Nobody else has submitted a prediction yet.</p>
            return (
              <>
                <p className="mb-3 font-semibold tabular-nums">
                  {done === items.length
                    ? 'You’ve voted on everything. You can change your mind until the cards are dealt.'
                    : `${done} of ${items.length} reviewed`}
                </p>
                <ErrorNote error={vote.error} />
                <ul className="space-y-2">
                  {items.map((item) => {
                    // Show the click at once instead of waiting for the server.
                    const pending = vote.isPending && vote.variables.id === item.id
                    const current = pending ? Number(vote.variables.approve) : item.vote
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-tint bg-surface p-3 pl-4"
                      >
                        <span className="wrap-anywhere min-w-0 font-medium text-lg leading-snug">
                          {item.text}
                        </span>
                        <span className="ml-auto flex shrink-0 gap-2">
                          {([1, 0] as const).map((value) => (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={current === value}
                              aria-label={`${value ? 'Keep' : 'Drop'}: ${item.text}`}
                              onClick={() => vote.mutate({ id: item.id, approve: value === 1 })}
                              className={`min-h-11 min-w-18 rounded-md border-2 px-3 font-semibold transition-colors ${
                                current !== value
                                  ? 'border-line text-ink-deep hover:bg-tint'
                                  : value
                                    ? 'border-fill bg-fill text-white'
                                    : 'border-drop bg-drop text-white'
                              }`}
                            >
                              {value ? 'Keep' : 'Drop'}
                            </button>
                          ))}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </>
            )
          }}
        </Loaded>
      )}

      {!!mine.data?.length && (
        <section className="mt-12">
          <h2 className="font-bold text-2xl text-ink-deep">How yours are doing</h2>
          <ul className="mt-2 divide-y-2 divide-tint">
            {mine.data.map((p) => (
              <li key={p.id} className="flex justify-between gap-4 py-2">
                <span className="wrap-anywhere min-w-0">{p.text}</span>
                <span className="shrink-0 tabular-nums">
                  {p.approvals} keep, {p.rejections} drop
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
