import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface DialogProps {
  title: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
  compact?: boolean
}

export function Dialog({ title, children, onClose, busy = false, compact = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = overflow
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={`dialog${compact ? ' dialog-compact' : ''}`}
      aria-labelledby="dialog-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      onClick={event => { if (event.target === event.currentTarget && !busy) onClose() }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Close dialog" title="Close" onClick={onClose} disabled={busy}><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}