import { type ReactNode, useEffect, useRef } from 'react'
import { Button } from './ui.tsx'

/** Fills a phone screen and floats on larger ones. Mount it to open it. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-x-clip overflow-y-auto overscroll-contain bg-paper p-4 text-ink backdrop:bg-black/70 sm:h-[min(44rem,92dvh)] sm:max-w-xl sm:rounded-2xl sm:p-6"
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
