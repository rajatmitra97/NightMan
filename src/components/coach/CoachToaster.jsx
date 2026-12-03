/* Voss's small reactions — the on-screen half of the single alert queue
   (pushToast in the store). One message at a time: the head of the queue
   leaves after TOAST_MS (or on ×) and the next takes its place. */
import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useStore } from '../../store'
import { TOAST_MS } from '../../constants'
import CoachPortrait from './CoachPortrait'

export default function CoachToaster() {
  const head = useStore((s) => s.toasts[0])
  const waiting = useStore((s) => Math.max(0, s.toasts.length - 1))
  const dismiss = useStore((s) => s.dismissToast)

  // the head's clock only starts once it is on screen
  useEffect(() => {
    if (!head) return
    const t = setTimeout(() => dismiss(head.id), TOAST_MS)
    return () => clearTimeout(t)
  }, [head, dismiss])

  const good = head?.tone === 'gold'

  return (
    <div className="pointer-events-none fixed left-1/2 top-3 z-[6000] w-[360px] max-w-[calc(100vw-24px)] -translate-x-1/2 sm:left-auto sm:right-5 sm:top-20 sm:translate-x-0">
      <AnimatePresence mode="wait">
        {head && (
          <motion.div
            key={head.id}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-auto flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-lg ${good ? 'border-line' : 'border-danger/60'}`}
            role="status"
          >
            <CoachPortrait mood={good ? 'nod' : 'contempt'} size={44} className="rounded-lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[11px] font-semibold tracking-wide text-muted">
                <span className={good ? '' : 'text-danger'}>{head.label}</span>
                {waiting > 0 && <span>+{waiting}</span>}
              </div>
              <div className="mt-0.5 text-[14px] leading-snug text-fg">{head.text}</div>
            </div>
            <button onClick={() => dismiss(head.id)} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-fg" aria-label="Dismiss">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
