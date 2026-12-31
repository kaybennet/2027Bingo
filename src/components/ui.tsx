import type { ComponentProps, ReactNode } from 'react'

const VARIANTS = {
  solid: 'px-4 bg-fill text-white hover:bg-fill-hover',
  outline: 'px-4 border-2 border-line text-ink-deep hover:bg-tint',
  quiet: 'text-ink underline decoration-2 underline-offset-4 hover:text-ink-deep',
}

export function Button({
  variant = 'solid',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-md font-semibold transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

export const inputClass =
  'min-h-11 w-full rounded-md border-2 border-line bg-surface px-3 text-base text-ink-deep placeholder:text-muted'

export function ErrorNote({ error }: { error: Error | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="font-medium text-dab-deep">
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
  if (!query.error) return <p className="py-8 text-ink">Lädt…</p>
  return (
    <div className="space-y-3 py-8">
      <ErrorNote error={query.error} />
      <Button variant="outline" onClick={() => query.refetch()}>
        Noch einmal versuchen
      </Button>
    </div>
  )
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-extrabold text-4xl text-ink-deep leading-none tracking-tight sm:text-5xl">
        {title}
      </h1>
      {children && <p className="mt-3 max-w-prose text-lg text-muted">{children}</p>}
    </div>
  )
}
