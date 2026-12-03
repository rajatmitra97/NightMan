/* The Journal: your own notes, end-of-day answers, and what you told Voss. */
import { useState } from 'react'
import { useStore } from '../store'
import { JOURNAL_KINDS } from '../constants'

const fmt = (ts) =>
  new Date(ts).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Journal() {
  const journal = useStore((s) => s.journal)
  const addJournal = useStore((s) => s.addJournal)
  const [text, setText] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    addJournal(text, 'thought')
    setText('')
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-semibold text-fg">Journal</h2>
        <span className="text-[13px] text-muted">{journal.length} entries</span>
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a note…" aria-label="New journal note" className="field min-w-0 flex-1" />
        <button type="submit" className="btn-gold" disabled={!text.trim()}>Save</button>
      </form>
      {journal.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-muted">No entries yet.</p>
      ) : (
        <ul className="mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">
          {journal.map((e) => {
            const meta = JOURNAL_KINDS[e.kind] || JOURNAL_KINDS.thought
            return (
              <li key={e.id} className="border-l-2 pl-3" style={{ borderColor: meta.color }}>
                <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
                  <span style={{ color: meta.color }}>{meta.label}</span>
                  <span>{fmt(e.at)}</span>
                </div>
                <p className="mt-0.5 break-words text-[15px] leading-snug text-fg">{e.text}</p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
