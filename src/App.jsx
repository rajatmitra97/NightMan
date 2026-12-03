import { useEffect } from 'react'
import { useStore } from './store'
import { normalizeTab } from './constants'
import TopNav from './components/shell/TopNav'
import BottomNav from './components/shell/BottomNav'
import TodayTab from './components/today/TodayTab'
import GoalsTab from './components/GoalsTab'
import YouTab from './components/you/YouTab'
import DeepWatch from './components/DeepWatch'
import GoalWizard from './components/GoalWizard'
import IdentityModal from './components/IdentityModal'
import CoachSheet from './components/coach/CoachSheet'
import CoachToaster from './components/coach/CoachToaster'
import CoachReckoning from './components/coach/CoachReckoning'

export default function App() {
  const activeTab = normalizeTab(useStore((s) => s.activeTab))

  // Resolve a focus session left dangling by a reload or close:
  // survived the clock → reward; interrupted → it counts as breaking focus.
  // Then turn any leftover brain-dump notes into ordinary tasks.
  useEffect(() => {
    const { focus, completeFocus, breakFocus, absorbWiretap } = useStore.getState()
    if (focus) {
      if (Date.now() >= focus.endsAt) completeFocus()
      else breakFocus()
    }
    absorbWiretap()
  }, [])

  // The day boundary: penalise overdue tasks once, re-arm routines.
  useEffect(() => {
    const roll = () => useStore.getState().rolloverCheck()
    roll()
    const t = setInterval(roll, 60_000)
    return () => clearInterval(t)
  }, [])

  // Voss: judge promises and maybe check in, every minute and on return to the tab.
  useEffect(() => {
    const tick = () => useStore.getState().coachTick()
    const onVis = () => { if (!document.hidden) tick() }
    tick()
    const t = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div className="min-h-screen bg-bg font-sans text-fg">
      <CoachToaster />
      <DeepWatch />
      <GoalWizard />
      <IdentityModal ready />
      <CoachReckoning />
      <CoachSheet />

      <TopNav activeTab={activeTab} />
      <main className="mx-auto w-full max-w-[720px] px-4 pb-28 pt-5 md:pb-12">
        {activeTab === 'today' && <TodayTab />}
        {activeTab === 'goals' && <GoalsTab />}
        {activeTab === 'you' && <YouTab />}
      </main>
      <BottomNav activeTab={activeTab} />
    </div>
  )
}
