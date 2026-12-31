import type { ComponentProps, ReactNode } from 'react'

const VARIANTS = {
  solid: 'px-5 bg-action text-paper enabled:hover:brightness-110',
  outline: 'border border-control px-5 enabled:hover:bg-line',
  soft: 'border border-sky/40 bg-sky/15 px-5 text-sky enabled:hover:bg-sky/30',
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
      className={`min-h-11 rounded-lg font-semibold transition duration-200 enabled:active:scale-[0.98] disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

/** For `Icon`. */
export const PENCIL = 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4'

export function Icon({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

/** Sits behind a text and shows on hover of the surrounding `group`, or always on touchscreens. */
export function PencilButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="-my-2 rounded-lg p-2 align-middle text-muted transition-opacity duration-200 hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
    >
      <Icon className="size-4!">
        <path d={PENCIL} />
      </Icon>
    </button>
  )
}

const AVATARS = ['bg-sky', 'bg-aqua', 'bg-denim', 'bg-ice']

/** The player's initials on their own colour. */
export function Avatar({ id, initials }: { id: number; initials: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center rounded-full font-bold text-paper ${AVATARS[(id - 1) % AVATARS.length]}`}
    >
      {initials}
    </span>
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

/** Entries are only separated by a line, so the board stays the one thing with boxes. */
export const listClass = 'divide-y divide-line border-line border-y'

export function ErrorNote({ error }: { error: Error | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="py-2 font-medium text-alert">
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
export function SectionTitle({ title }: { title: string }) {
  return <h2 className="mb-5 font-bold text-xl leading-tight">{title}</h2>
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-baseline gap-x-4">
      <h1 className="wrap-anywhere font-bold text-3xl leading-tight">{title}</h1>
      {children && <p className="text-muted empty:hidden">{children}</p>}
    </div>
  )
}
