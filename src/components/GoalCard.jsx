/* ═══════════════════════════════════════════════════════════════════
   GOAL CARD — one goal: header, progress, next action, and (expanded)
   outcome, obstacle, if-then plans, milestones and status actions.
   ═══════════════════════════════════════════════════════════════════ */
import { useMemo, useState } from 'react'
import { useStore, todayKey } from '../store'
import { SECTORS, GOAL_CAP } from '../constants'
import { finishProgress, ongoingProgress, nextAction } from '../lib/goals'

const PILL = {
  on_track: { text: 'On track', cls: 'border-gold/60 text-gold' },
  behind: { text: 'Behind', cls: 'border-hud/70 text-hud' },
  overdue: { text: 'Overdue', cls: 'border-hud text-hud bg-hud/10' },
}
const CAP_NOTE = `${GOAL_CAP} active is the limit. Pause one first.`
const smallBtn = 'btn-hud !px-3 !py-1 !text-[12px] disabled:opacity-40 disabled:cursor-not-allowed'

export default function GoalCard({ goal, compact = false }) {
  const tasks = useStore((s) => s.tasks)
  const closedTasks = useStore((s) => s.closedTasks)
  const openWizard = useStore((s) => s.openWizard)
  const startFocus = useStore((s) => s.startFocus)
  const assignToTodayNextSlot = useStore((s) => s.assignToTodayNextSlot)
  const milestoneToTask = useStore((s) => s.milestoneToTask)
  const addTask = useStore((s) => s.addTask)
  const activateGoal = useStore((s) => s.activateGoal)
  const pauseGoal = useStore((s) => s.pauseGoal)
  const dropGoal = useStore((s) => s.dropGoal)
  const retireGoal = useStore((s) => s.retireGoal)
  const completeGoal = useStore((s) => s.completeGoal)
  const addPlan = useStore((s) => s.addPlan)
  const removePlan = useStore((s) => s.removePlan)
  const addMilestone = useStore((s) => s.addMilestone)
  const toggleMilestone = useStore((s) => s.toggleMilestone)

  const [note, setNote] = useState('')
  const [dropping, setDropping] = useState(false)
  const [dropReason, setDropReason] = useState('')
  const [nextTitle, setNextTitle] = useState('')
  const [msTitle, setMsTitle] = useState('')
  const [planIf, setPlanIf] = useState('')
  const [planThen, setPlanThen] = useState('')

  const today = todayKey()
  const accent = SECTORS[goal.sector]?.accent || '#999'
  const isFinish = goal.kind === 'finish'
  const isActive = goal.status === 'active'
  const isOpen = goal.status === 'active' || goal.status === 'paused'

  const fin = useMemo(() => (isFinish ? finishProgress(goal, today) : null), [goal, isFinish, today])
  const ong = useMemo(
    () => (!isFinish ? ongoingProgress(goal, closedTasks, today) : null),
    [goal, isFinish, closedTasks, today],
  )
  const next = useMemo(() => nextAction(goal, tasks, today), [goal, tasks, today])

  const onActivate = () => {
    const r = activateGoal(goal.id)
    if (r && !r.ok) setNote(r.reason === 'cap' ? CAP_NOTE : r.reason === 'needs_plan' ? 'Add an if-then plan first.' : '')
    else setNote('')
  }
  const onDrop = () => {
    dropGoal(goal.id, dropReason)
    setDropping(false)
    setDropReason('')
  }
  const onAddNext = (e) => {
    e.preventDefault()
    const title = nextTitle.trim()
    if (!title) return
    addTask({ title, sector: goal.sector, threat: 'MEDIUM', goalId: goal.id })
    setNextTitle('')
  }
  const onAddMilestone = (e) => {
    e.preventDefault()
    const title = msTitle.trim()
    if (!title) return
    addMilestone(goal.id, title)
    setMsTitle('')
  }
  const onAddPlan = (e) => {
    e.preventDefault()
    if (!planIf.trim() || !planThen.trim()) return
    addPlan(goal.id, planIf.trim(), planThen.trim())
    setPlanIf('')
    setPlanThen('')
  }

  const allDone = isFinish && (goal.milestones || []).length > 0 && (goal.milestones || []).every((m) => m.done)
  const dots = ong ? Math.min(14, Math.max(1, ong.target || 1)) : 0

  return (
    <div
      className={`border border-rule bg-void/60 ${compact ? 'min-w-0 p-3' : 'p-4'}`}
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <h3 className={`font-display font-semibold uppercase tracking-[0.04em] text-bone ${compact ? 'min-w-0 truncate text-[15px]' : 'text-[18px]'}`}>{goal.title}</h3>
        <span className="border border-rule px-1.5 py-0.5 font-display text-[11px] uppercase tracking-[0.2em] text-ash">
          {isFinish ? 'Finish line' : 'Ongoing'}
        </span>
        <span className="font-display text-[11px] uppercase tracking-[0.2em]" style={{ color: accent }}>
          {SECTORS[goal.sector]?.name}
        </span>
      </div>

      {goal.needsPlan && (
        <div className="mt-2">
          <button type="button" className={smallBtn} onClick={() => openWizard(goal.id)}>Finish setting up</button>
        </div>
      )}

      {/* progress */}
      {isFinish && fin && (
        <div className="mt-3">
          {fin.state === 'no_milestones' ? (
            <button type="button" className={smallBtn} onClick={() => openWizard(goal.id)}>Add milestones</button>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 bg-rule">
                  <div className="h-full" style={{ width: `${Math.round((fin.fraction || 0) * 100)}%`, background: accent }} />
                </div>
                <span className="font-mono text-[12px] text-bone">{fin.done}/{fin.total}</span>
                {PILL[fin.state] && (
                  <span className={`border px-1.5 py-0.5 font-display text-[11px] uppercase tracking-[0.2em] ${PILL[fin.state].cls}`}>
                    {PILL[fin.state].text}
                  </span>
                )}
              </div>
              {fin.state === 'no_deadline' && (
                <button type="button" className={`${smallBtn} mt-2`} onClick={() => openWizard(goal.id)}>Set a deadline</button>
              )}
            </>
          )}
        </div>
      )}
      {!isFinish && ong && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex gap-1" aria-label={`${ong.thisWeek} of ${ong.target} this week`}>
            {Array.from({ length: dots }, (_, i) => (
              <span
                key={i}
                className="h-3 w-3 rounded-full border"
                style={{ borderColor: accent, background: i < ong.thisWeek ? accent : 'transparent' }}
              />
            ))}
          </div>
          <span className="font-mono text-[12px] text-bone">{ong.thisWeek}/{ong.target} this week</span>
          <span className="font-mono text-[12px] text-ash">
            {ong.consistency.of === 0 ? 'first week' : `${ong.consistency.met} of ${ong.consistency.of} weeks`}
          </span>
        </div>
      )}

      {/* next action */}
      {isActive && (
        <div className={`border-t border-rule ${compact ? 'mt-2 pt-2' : 'mt-3 pt-3'}`}>
          <div className="mb-1.5 font-display text-[11px] uppercase tracking-[0.25em] text-ash">Next action</div>
          {next.kind === 'task' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] text-bone">{next.task.title}</span>
              <button type="button" className={smallBtn} onClick={() => startFocus(next.task.id)}>Focus</button>
              <button type="button" className={smallBtn} onClick={() => assignToTodayNextSlot(next.task.id)}>Schedule</button>
            </div>
          )}
          {next.kind === 'milestone' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] text-bone">{next.milestone.title}</span>
              <button type="button" className={smallBtn} onClick={() => milestoneToTask(goal.id, next.milestone.id)}>
                Make it a task
              </button>
            </div>
          )}
          {next.kind === 'none' && (
            <form onSubmit={onAddNext} className="flex gap-2">
              <input
                className="field flex-1"
                value={nextTitle}
                onChange={(e) => setNextTitle(e.target.value)}
                placeholder="What's the next step?"
              />
              <button type="submit" className={smallBtn} disabled={!nextTitle.trim()}>Add</button>
            </form>
          )}
        </div>
      )}

      {/* expanded view */}
      {!compact && (
        <div className="mt-4 space-y-4 border-t border-rule pt-3">
          {goal.outcome && (
            <div>
              <div className="font-display text-[11px] uppercase tracking-[0.25em] text-ash">Outcome</div>
              <p className="font-mono text-[13px] text-bone">{goal.outcome}</p>
            </div>
          )}
          {goal.obstacle?.text && (
            <div>
              <div className="font-display text-[11px] uppercase tracking-[0.25em] text-ash">Obstacle</div>
              <p className="font-mono text-[13px] text-bone">{goal.obstacle.text}</p>
            </div>
          )}

          {isOpen && (
            <div>
              <div className="mb-1 font-display text-[11px] uppercase tracking-[0.25em] text-ash">If-then plans</div>
              <ul className="space-y-1">
                {(goal.plans || []).map((p) => (
                  <li key={p.id} className="flex items-start gap-2 font-mono text-[13px] text-bone">
                    <span className="flex-1">{p.if} → {p.then}</span>
                    <button type="button" aria-label="Remove plan" className="text-ash hover:text-hud" onClick={() => removePlan(goal.id, p.id)}>×</button>
                  </li>
                ))}
              </ul>
              <form onSubmit={onAddPlan} className="mt-2 flex flex-wrap gap-2">
                <input className="field min-w-0 flex-1" value={planIf} onChange={(e) => setPlanIf(e.target.value)} placeholder="If…" />
                <input className="field min-w-0 flex-1" value={planThen} onChange={(e) => setPlanThen(e.target.value)} placeholder="Then I will…" />
                <button type="submit" className={smallBtn} disabled={!planIf.trim() || !planThen.trim()}>Add plan</button>
              </form>
            </div>
          )}

          {(isFinish || (goal.milestones || []).length > 0) && (
            <div>
              <div className="mb-1 font-display text-[11px] uppercase tracking-[0.25em] text-ash">Milestones</div>
              <ul className="space-y-1">
                {(goal.milestones || []).map((m) => (
                  <li key={m.id} className="flex items-center gap-2 font-mono text-[13px] text-bone">
                    <input
                      type="checkbox"
                      checked={!!m.done}
                      disabled={!isOpen}
                      onChange={() => toggleMilestone(goal.id, m.id)}
                    />
                    <span className={m.done ? 'text-ash line-through' : ''}>{m.title}</span>
                  </li>
                ))}
              </ul>
              {isOpen && (
                <form onSubmit={onAddMilestone} className="mt-2 flex gap-2">
                  <input className="field flex-1" value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="Add a milestone" />
                  <button type="submit" className={smallBtn} disabled={!msTitle.trim()}>Add</button>
                </form>
              )}
            </div>
          )}

          {isOpen && (
            <div>
              <div className="flex flex-wrap gap-2">
                {isActive ? (
                  <button type="button" className={smallBtn} onClick={() => pauseGoal(goal.id)}>Pause</button>
                ) : (
                  !goal.needsPlan && <button type="button" className={smallBtn} onClick={onActivate}>Activate</button>
                )}
                {isActive && isFinish && (
                  <button type="button" className={smallBtn} disabled={!allDone} onClick={() => completeGoal(goal.id)}>Complete</button>
                )}
                {isActive && !isFinish && (
                  <button type="button" className={smallBtn} onClick={() => retireGoal(goal.id)}>Retire</button>
                )}
                <button type="button" className={smallBtn} onClick={() => openWizard(goal.id)}>Edit</button>
                <button type="button" className={smallBtn} onClick={() => setDropping((v) => !v)}>Drop</button>
              </div>
              {dropping && (
                <form
                  onSubmit={(e) => { e.preventDefault(); onDrop() }}
                  className="mt-2 flex gap-2"
                >
                  <input
                    className="field flex-1"
                    value={dropReason}
                    onChange={(e) => setDropReason(e.target.value)}
                    placeholder="Why drop it? One line."
                    autoFocus
                  />
                  <button type="submit" className={smallBtn}>Confirm drop</button>
                </form>
              )}
              {note && <p className="mt-2 font-mono text-[12px] text-hud">{note}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
