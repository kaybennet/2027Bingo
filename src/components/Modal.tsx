import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react'
import { Button } from './ui.tsx'

/** Fills a phone screen and floats on larger ones; `compact` always floats. Mount it to open it. */
export function Modal({
  title,
  compact = false,
  onClose,
  children,
}: {
  title: string
  compact?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // Only a click that also began outside closes, not a swipe or text selection that ends there.
  const pressedOutside = useRef(false)
  const isOutside = ({ clientX, clientY }: MouseEvent) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return false
    return clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom
  }
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog?.close()
  }, [])
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a dialog
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        pressedOutside.current = isOutside(event)
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) onClose()
        pressedOutside.current = false
      }}
      className={`m-auto w-full overflow-x-clip overflow-y-auto overscroll-contain bg-paper text-ink backdrop:bg-black/70 sm:rounded-2xl ${
        compact
          ? 'max-w-[min(26rem,calc(100vw-2rem))] rounded-2xl p-5'
          : 'h-dvh max-h-none max-w-none p-4 sm:h-[min(44rem,92dvh)] sm:max-w-xl sm:p-6'
      }`}
    >
      <div className="flex min-h-full flex-col">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="font-bold text-xl">{title}</h2>
          <Button variant="quiet" onClick={onClose}>
            Schließen
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
