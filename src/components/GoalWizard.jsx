/* ═══════════════════════════════════════════════════════════════════
   GOAL WIZARD — 4-step WOOP setup: Wish, Outcome, Obstacle, Plan.
   Opened with openWizard(goalId?). With an id it edits that goal (starting
   at the plan step when the goal still needs one); without one it creates.
   ═══════════════════════════════════════════════════════════════════ */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, todayKey } from '../store'
import { SECTORS, SECTOR_ORDER, ROGUES, ROGUE_ORDER, PER_WEEK_MIN, PER_WEEK_MAX } from '../constants'
import { finishSetupIssue, ongoingTargetHint } from '../lib/goals'

const rid = () => Math.random().toString(36).slice(2, 10)
const STEPS = ['Goal', 'Outcome', 'Obstacle', 'Plan']
const clampWeek = (n) => Math.min(PER_WEEK_MAX, Math.max(PER_WEEK_MIN, Number.isFinite(n) ? n : 3))

function initialForm(goal) {
  if (!goal) {
    return {
      title: '', kind: 'finish', sector: SECTOR_ORDER[0], outcome: '',
      obstacleText: '', cause: null,
      plans: [{ id: rid(), if: '', then: '' }],
      deadline: '', milestones: [], perWeek: 3,
    }
  }
  const plans = goal.plans?.length ? goal.plans.map((p) => ({ ...p })) : [{ id: rid(), if: '', then: '' }]
  const cause = goal.obstacle?.cause
  const causeText = cause && ROGUES[cause]?.cause
  if (causeText && !plans.some((p) => p.if) && !plans[0].if.trim()) {
    plans[0] = { ...plans[0], if: `If I notice ${causeText.toLowerCase()}…` }
  }
  return {
    title: goal.title || '',
    kind: goal.kind || 'finish',
    sector: goal.sector || SECTOR_ORDER[0],
    outcome: goal.outcome || '',
    obstacleText: goal.obstacle?.text || '',
    cause: goal.obstacle?.cause || null,
    plans,
    deadline: goal.deadline || '',
    milestones: (goal.milestones || []).map((m) => ({ ...m })),
    perWeek: clampWeek(goal.perWeek ?? 3),
  }
}

export default function GoalWizard() {
  const wizard = useStore((s) => s.wizard)
  return (
    <AnimatePresence>
      {wizard && <WizardPanel key={wizard.nonce} goalId={wizard.goalId} startStep={wizard.step} />}
    </AnimatePresence>
  )
}

function WizardPanel({ goalId, startStep }) {
  const goal = useStore((s) => (goalId ? s.goals.find((g) => g.id === goalId) : null))
  const closedTasks = useStore((s) => s.closedTasks)
  const firstNight = useStore((s) => s.firstNight)
  const addGoal = useStore((s) => s.addGoal)
  const updateGoal = useStore((s) => s.updateGoal)
  const closeWizard = useStore((s) => s.closeWizard)

  const [form, setForm] = useState(() => initialForm(goal))
  const [step, setStep] = useState(() => startStep || (goal?.needsPlan ? 4 : 1))
  const [notice, setNotice] = useState(null)
  const [error, setError] = useState(null)
  const planTouched = useRef(!!goal?.plans?.some((p) => p.if))
  const set = (patch) => { setError(null); setForm((f) => ({ ...f, ...patch })) }

  const today = todayKey()
  const finish = form.kind === 'finish'
  const kindLocked = !!goal && (goal.milestones || []).length > 0

  // Esc closes without saving (also from the notice).
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') closeWizard() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeWizard])

  const next = () => {
    if (step === 1 && !form.title.trim()) { setError('Give the goal a title.'); return }
    if (step === 3 && !planTouched.current && form.cause) {
      const cause = ROGUES[form.cause]?.cause
      if (cause) {
        setForm((f) => {
          const [first, ...rest] = f.plans
          if (first && !first.if.trim()) return { ...f, plans: [{ ...first, if: `If I notice ${cause.toLowerCase()}…` }, ...rest] }
          return f
        })
      }
    }
    setError(null)
    setStep((s) => Math.min(4, s + 1))
  }
  const back = () => { setError(null); setStep((s) => Math.max(1, s - 1)) }

  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
    const tag = e.target.tagName
    if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return
    e.preventDefault()
    if (step < 4) next()
  }

  const setPlan = (i, patch) => {
    if (patch.if !== undefined) planTouched.current = true
    set({ plans: form.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  }
  const setMilestone = (i, title) => set({ milestones: form.milestones.map((m, j) => (j === i ? { ...m, title } : m)) })

  const cleanPlans = () => form.plans
    .map((p) => ({ ...p, if: p.if.trim(), then: p.then.trim() }))
    .filter((p) => p.if && p.then)
  const cleanMilestones = () => form.milestones
    .map((m) => ({ ...m, title: (m.title || '').trim() }))
    .filter((m) => m.title)
    .map((m) => ({
      done: false, doneDate: null, paid: false, viaTask: false, ...m, id: m.id || rid(),
    }))

  const fields = (plans, milestones) => ({
    title: form.title.trim(),
    kind: form.kind,
    sector: form.sector,
    outcome: form.outcome.trim(),
    obstacle: { text: form.obstacleText.trim(), cause: form.cause },
    plans,
    deadline: finish ? form.deadline || null : null,
    milestones: finish ? milestones : [],
    perWeek: finish ? null : clampWeek(form.perWeek),
  })

  const finishUp = (status) => {
    if (status === 'paused') setNotice('Saved as paused. You already have 3 active goals.')
    else closeWizard()
  }

  const save = () => {
    if (!form.title.trim()) { setError('Give the goal a title.'); setStep(1); return }
    const plans = cleanPlans()
    if (!plans.length) { setError('Add at least one if-then plan with both parts filled in.'); return }
    if (finish && !form.deadline) { setError('Set a deadline for a finish-line goal.'); return }
    const data = fields(plans, cleanMilestones())
    if (goal) {
      updateGoal(goal.id, { ...data, plans: plans.map((p) => ({ ...p, id: p.id || rid() })), needsPlan: false })
      closeWizard()
      return
    }
    const r = addGoal({ ...data, needsPlan: false })
    finishUp(r.status)
  }

  const saveDraft = () => {
    if (!form.title.trim()) { setError('Give the goal a title.'); setStep(1); return }
    const data = fields(cleanPlans(), cleanMilestones())
    if (goal) {
      updateGoal(goal.id, { ...data, plans: data.plans.map((p) => ({ ...p, id: p.id || rid() })) })
    } else {
      // needsPlan keeps a draft paused even when a full plan happens to be filled in.
      addGoal({ ...data, needsPlan: true })
    }
    closeWizard()
  }

  // realism hints (inline, never blocking)
  let hint = null
  if (step === 4) {
    if (finish) {
      const issue = finishSetupIssue({ deadline: form.deadline || null, milestones: cleanMilestones() }, today)
      if (issue?.kind === 'past') hint = { text: 'That deadline is already in the past.' }
      else if (issue?.kind === 'too_dense') {
        hint = { text: 'That is a lot of milestones for the time left.', suggest: issue.suggest, apply: () => set({ deadline: issue.suggest }) }
      }
    } else {
      const h = ongoingTargetHint(clampWeek(form.perWeek), form.sector, closedTasks, firstNight, today)
      if (h) {
        hint = { text: `That is well above your recent pace in this sector. Try ${h.suggest} a week.`, suggest: h.suggest, apply: () => set({ perWeek: h.suggest }) }
      }
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[9300] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-void/88 backdrop-blur-md" onClick={closeWizard} />
      <motion.div
        initial={{ scale: 0.94, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label="Goal setup"
        onKeyDown={onKeyDown}
        className="glass hud-corners relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto p-6"
      >
        {notice ? (
          <div>
            <p className="mb-5 font-mono text-[13px] text-bone">{notice}</p>
            <button className="btn-gold" onClick={closeWizard} autoFocus>Close</button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between">
              <div className="font-display text-[12px] font-semibold tracking-[0.3em] text-bone-dim">
                {goal ? 'EDIT GOAL' : 'NEW GOAL'} · {step}/4 · {STEPS[step - 1].toUpperCase()}
              </div>
              <button className="font-mono text-[12px] text-ash hover:text-bone" onClick={closeWizard} aria-label="Close">Esc</button>
            </div>

            {step === 1 && (
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1 block font-mono text-[12px] text-bone-dim">Goal</span>
                  <input
                    className="field w-full" autoFocus value={form.title} maxLength={120}
                    placeholder="What do you want?"
                    onChange={(e) => set({ title: e.target.value })}
                  />
                </label>
                <div className="flex gap-2">
                  {[['finish', 'Finish line'], ['ongoing', 'Ongoing']].map(([k, label]) => (
                    <button
                      key={k} type="button" aria-pressed={form.kind === k}
                      disabled={kindLocked}
                      onClick={() => set({ kind: k })}
                      className={`flex-1 border px-3 py-2 font-display text-[13px] tracking-[0.1em] transition ${form.kind === k ? 'border-gold bg-gold/10 text-gold' : 'border-rule text-bone-dim hover:border-bone-dim'} disabled:cursor-not-allowed disabled:opacity-60`}
                    >{label}</button>
                  ))}
                </div>
                {kindLocked && <p className="font-mono text-[12px] text-ash">Kind is fixed once milestones exist.</p>}
                <label className="block">
                  <span className="mb-1 block font-mono text-[12px] text-bone-dim">Sector</span>
                  <select className="field w-full" value={form.sector} onChange={(e) => set({ sector: e.target.value })}>
                    {SECTOR_ORDER.map((k) => <option key={k} value={k}>{SECTORS[k].name}</option>)}
                  </select>
                </label>
              </div>
            )}

            {step === 2 && (
              <label className="block">
                <span className="mb-1 block font-mono text-[12px] text-bone-dim">If you get there, what changes?</span>
                <input
                  className="field w-full" autoFocus value={form.outcome} maxLength={200}
                  placeholder="Optional. You can skip this."
                  onChange={(e) => set({ outcome: e.target.value })}
                />
              </label>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block font-mono text-[12px] text-bone-dim">What inside you is most likely to stop you?</span>
                  <input
                    className="field w-full" autoFocus value={form.obstacleText} maxLength={200}
                    onChange={(e) => set({ obstacleText: e.target.value })}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {ROGUE_ORDER.map((k) => (
                    <button
                      key={k} type="button" aria-pressed={form.cause === k}
                      onClick={() => set({ cause: form.cause === k ? null : k })}
                      className={`border px-3 py-1.5 font-mono text-[12px] transition ${form.cause === k ? 'border-gold bg-gold/10 text-gold' : 'border-rule text-bone-dim hover:border-bone-dim'}`}
                    >{ROGUES[k].cause}</button>
                  ))}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="font-mono text-[12px] text-bone-dim">If-then plan</div>
                  {form.plans.map((p, i) => (
                    <div key={p.id} className="space-y-1.5 border border-rule p-2">
                      <input
                        className="field w-full" placeholder="If…" aria-label={`If ${i + 1}`}
                        autoFocus={i === 0} value={p.if} onChange={(e) => setPlan(i, { if: e.target.value })}
                      />
                      <input
                        className="field w-full" placeholder="Then I will…" aria-label={`Then ${i + 1}`}
                        value={p.then} onChange={(e) => setPlan(i, { then: e.target.value })}
                      />
                      {form.plans.length > 1 && (
                        <button type="button" className="font-mono text-[11px] text-ash hover:text-bone"
                          onClick={() => set({ plans: form.plans.filter((_, j) => j !== i) })}>Remove</button>
                      )}
                    </div>
                  ))}
                  <button type="button" className="font-mono text-[12px] text-hud hover:underline"
                    onClick={() => set({ plans: [...form.plans, { id: rid(), if: '', then: '' }] })}>+ another</button>
                </div>

                {finish ? (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-1 block font-mono text-[12px] text-bone-dim">Deadline</span>
                      <input type="date" className="field" value={form.deadline} onChange={(e) => set({ deadline: e.target.value })} />
                    </label>
                    <div className="space-y-1.5">
                      <div className="font-mono text-[12px] text-bone-dim">Milestone</div>
                      {form.milestones.map((m, i) => (
                        <div key={m.id || i} className="flex gap-2">
                          <input
                            className="field flex-1" aria-label={`Milestone ${i + 1}`} value={m.title}
                            onChange={(e) => setMilestone(i, e.target.value)}
                          />
                          <button type="button" className="font-mono text-[12px] text-ash hover:text-bone"
                            onClick={() => set({ milestones: form.milestones.filter((_, j) => j !== i) })}
                            aria-label={`Remove milestone ${i + 1}`}>×</button>
                        </div>
                      ))}
                      <button type="button" className="font-mono text-[12px] text-hud hover:underline"
                        onClick={() => set({ milestones: [...form.milestones, { title: '' }] })}>+ milestone</button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="mb-1 font-mono text-[12px] text-bone-dim">Times per week</div>
                    <div className="flex items-center gap-3">
                      <button type="button" className="btn-hud !px-3" aria-label="Fewer"
                        onClick={() => set({ perWeek: clampWeek(form.perWeek - 1) })}>−</button>
                      <span className="w-8 text-center font-display text-[18px] font-bold text-bone">{form.perWeek}</span>
                      <button type="button" className="btn-hud !px-3" aria-label="More"
                        onClick={() => set({ perWeek: clampWeek(form.perWeek + 1) })}>+</button>
                    </div>
                  </div>
                )}

                {hint && (
                  <div className="border border-gold/40 bg-gold/5 p-2 font-mono text-[12px] text-bone-dim" role="status">
                    {hint.text}
                    {hint.apply && (
                      <button type="button" className="ml-2 text-gold hover:underline" onClick={hint.apply}>Use suggestion</button>
                    )}
                  </div>
                )}
              </div>
            )}

            {error && <p className="mt-3 font-mono text-[12px] text-blood" role="alert">{error}</p>}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="font-mono text-[12px] text-ash hover:text-bone" onClick={saveDraft}>Save draft</button>
              <div className="flex gap-2">
                {step > 1 && <button type="button" className="btn-hud" onClick={back}>Back</button>}
                {step < 4
                  ? <button type="button" className="btn-gold" onClick={next}>Next</button>
                  : <button type="button" className="btn-gold" onClick={save}>Save</button>}
              </div>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
