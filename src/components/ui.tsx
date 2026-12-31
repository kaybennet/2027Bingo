import type { ComponentProps, ReactNode } from 'react'

const VARIANTS = {
  solid:
    'px-5 bg-linear-to-b from-[#ffdc85] to-yellow text-paper shadow-md shadow-yellow/10 enabled:hover:-translate-y-0.5 enabled:hover:shadow-lg enabled:hover:shadow-yellow/30',
  outline:
    'border border-control px-5 enabled:hover:-translate-y-0.5 enabled:hover:border-ink enabled:hover:bg-line',
  quiet: 'text-muted underline decoration-1 underline-offset-4 hover:text-ink',
}

export function Button({
  variant = 'solid',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-lg font-semibold transition duration-200 enabled:active:scale-95 disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

/** Asks in place before something that can't be undone. */
export function Confirm({
  action,
  disabled,
  onConfirm,
  onCancel,
  children,
}: {
  action: string
  disabled?: boolean
  onConfirm: () => void
  onCancel: () => void
  children: ReactNode
}) {
  return (
    <div className="space-y-3 py-2">
      <p>{children}</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={disabled} onClick={onConfirm}>
          {action}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </div>
  )
}

export const inputClass =
  'min-h-11 w-full rounded-lg border border-control bg-surface px-3 placeholder:text-muted'

/** Every entry is its own block, so it is clear what belongs together. */
export const listClass = 'grid gap-3 *:rounded-xl *:bg-surface *:px-4'

export function ErrorNote({ error }: { error: Error | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="py-2 font-medium text-error">
      {error.message}
    </p>
  )
}

type QueryLike<T> = { data: T | undefined; error: Error | null; refetch: () => unknown }

/** Shows data once loaded; keeps showing old data if a background refresh fails. */
export function Loaded<T>({
  query,
  children,
}: {
  query: QueryLike<T>
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (!query.error) return <p className="py-8 text-muted">Lädt…</p>
  return (
    <div className="space-y-3 py-8">
      <ErrorNote error={query.error} />
      <Button variant="outline" onClick={() => query.refetch()}>
        Noch einmal versuchen
      </Button>
    </div>
  )
}

/** Heads a further part of a page that already has a PageTitle. */
export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="font-bold text-xl leading-tight">{title}</h2>
      {children && <p className="text-muted">{children}</p>}
    </div>
  )
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 space-y-1">
      <h1 className="wrap-anywhere font-bold text-3xl leading-tight">{title}</h1>
      {children && <p className="text-muted empty:hidden">{children}</p>}
    </div>
  )
}
