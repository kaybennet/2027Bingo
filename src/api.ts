import { QueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { type ClientResponse, hc } from 'hono/client'
import type { AppType } from '../server/app.ts'
import type { Phase } from '../shared/bingo.ts'

const { api } = hc<AppType>('/')

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 2_000, retry: 1 } },
})

async function unwrap<T>(request: Promise<ClientResponse<T, number, 'json'>>): Promise<T> {
  const res = await request.catch(() => {
    throw new Error(
      'Der Server ist nicht erreichbar. Prüf deine Verbindung und versuch es noch einmal.',
    )
  })
  if (res.ok) return (await res.json()) as T
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  throw new Error(
    body?.error ?? 'Der Server hat nicht richtig geantwortet. Versuch es noch einmal.',
  )
}

// Polling keeps everyone in step when the host moves the game on.
const POLL = { refetchInterval: 5_000 }

export const useSession = () =>
  useQuery({ queryKey: ['session'], queryFn: () => unwrap(api.session.$get()), ...POLL })
export const useOverview = () =>
  useQuery({ queryKey: ['overview'], queryFn: () => unwrap(api.overview.$get()), ...POLL })
export type OverviewPlayer = NonNullable<ReturnType<typeof useOverview>['data']>['players'][number]
export const useReviews = () =>
  useQuery({ queryKey: ['reviews'], queryFn: () => unwrap(api.reviews.$get()), ...POLL })
export const useCards = () =>
  useQuery({ queryKey: ['cards'], queryFn: () => unwrap(api.cards.$get()), ...POLL })

export type CardsData = NonNullable<ReturnType<typeof useCards>['data']>

/** Every change refetches whatever is on screen, on failure too, so the UI never goes stale. */
function useChange<V>(mutationFn: (variables: V) => Promise<unknown>) {
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries() })
}

type Credentials = { name: string; password: string; inviteCode?: string }
export const useAuth = () =>
  useChange(({ mode, ...json }: Credentials & { mode: 'register' | 'login' }) =>
    unwrap(api[mode].$post({ json })),
  )

export const useLogout = () =>
  useMutation({
    mutationFn: () => unwrap(api.logout.$post()),
    onSuccess: () => queryClient.resetQueries(),
  })

const param = (id: number) => ({ id: String(id) })

export const useAddPrediction = () =>
  useChange((text: string) => unwrap(api.predictions.$post({ json: { text } })))
export const useEditPrediction = () =>
  useChange(({ id, text }: { id: number; text: string }) =>
    unwrap(api.predictions[':id'].$patch({ param: param(id), json: { text } })),
  )
export const useDeletePrediction = () =>
  useChange((id: number) => unwrap(api.predictions[':id'].$delete({ param: param(id) })))
export const useVote = () =>
  useChange(({ id, approve }: { id: number; approve: boolean }) =>
    unwrap(api.reviews[':id'].$put({ param: param(id), json: { approve } })),
  )
export type ReviewItem = NonNullable<ReturnType<typeof useReviews>['data']>[number]
export const useRemovePrediction = () =>
  useChange((id: number) => unwrap(api.host.predictions[':id'].$delete({ param: param(id) })))
/** The host may reword anyone's prediction, even after the deal. */
export const useRewordPrediction = () =>
  useChange(({ id, text }: { id: number; text: string }) =>
    unwrap(api.host.predictions[':id'].$patch({ param: param(id), json: { text } })),
  )
export const useSetPhase = () =>
  useChange((phase: Phase) => unwrap(api.host.phase.$post({ json: { phase } })))
export const useHostPlayers = () =>
  useQuery({ queryKey: ['host-players'], queryFn: () => unwrap(api.host.players.$get()), ...POLL })
export const useRemovePlayer = () =>
  useChange((id: number) => unwrap(api.host.players[':id'].$delete({ param: param(id) })))
export const useRenamePlayer = () =>
  useChange(({ id, name }: { id: number; name: string }) =>
    unwrap(api.host.players[':id'].$patch({ param: param(id), json: { name } })),
  )
export const useBlockPlayer = () =>
  useChange(({ id, blocked }: { id: number; blocked: boolean }) =>
    unwrap(api.host.players[':id'].blocked.$put({ param: param(id), json: { blocked } })),
  )
export const useResetPassword = () =>
  useMutation({
    mutationFn: (id: number) =>
      unwrap(api.host.players[':id'].password.$post({ param: param(id) })),
  })
export const useMark = (userId: number) =>
  useMutation({
    mutationFn: ({ id, marked }: { id: number; marked: boolean }) =>
      unwrap(api.marks[':id'].$put({ param: param(id), json: { marked } })),
    // Mark the square at once instead of waiting for the server.
    onMutate: async ({ id, marked }) => {
      await queryClient.cancelQueries({ queryKey: ['cards'] })
      queryClient.setQueryData<CardsData>(['cards'], (data) => {
        if (!data) return data
        const predictions = data.predictions.map((p) => {
          if (p.id !== id) return p
          const others = p.marks.filter((mark) => mark.userId !== userId)
          return { ...p, marks: marked ? [...others, { userId, at: Date.now() }] : others }
        })
        return { ...data, predictions }
      })
    },
    // With several quick clicks, only the last one refetches, so none of them flickers back.
    onSettled: () => {
      if (queryClient.isMutating() === 1) return queryClient.invalidateQueries()
    },
  })
