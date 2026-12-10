'use client'

import { useLayoutEffect, useRef } from 'react'

interface Props {
  /** Read out by screen readers when the dialog opens */
  label: string
  onClose: () => void
  children: React.ReactNode
}

/** Centered modal on a native <dialog>: the browser traps focus, closes on Escape and returns focus to the opener. */
export function Modal({ label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  // Layout effect: close() only gives focus back while the dialog is still in the document
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center bg-black/70 p-4 text-fg backdrop:bg-transparent"
    >
      {children}
    </dialog>
  )
}
