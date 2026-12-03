/* YOU — who you're becoming, your life areas, your record, your notes. */
import { useStore } from '../../store'
import { AlterEgoCard } from '../IdentityModal'
import HeroPanel from '../HeroPanel'
import Sectors from '../Sectors'
import Analytics from '../Analytics'
import LongWatchHeatmap from '../LongWatchHeatmap'
import Journal from '../Journal'
import Settings from './Settings'

function Stat({ n, label }) {
  return (
    <div className="rounded-xl bg-card-raised p-3">
      <div className="font-display text-[26px] font-semibold leading-none text-fg tabular-nums">{n}</div>
      <div className="mt-1 text-[13px] text-muted">{label}</div>
    </div>
  )
}

export default function YouTab() {
  const streak = useStore((s) => s.streak)
  const done = useStore((s) => s.closedTasks.filter((t) => t.done && !t.failed).length)
  const failed = useStore((s) => s.failedCount)
  return (
    <div className="space-y-5">
      <AlterEgoCard />
      <HeroPanel />
      <Sectors />
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5">
        <h2 className="text-[17px] font-semibold text-fg">Stats</h2>
        <div className="grid grid-cols-3 gap-2">
          <Stat n={streak} label="day streak" />
          <Stat n={done} label="tasks done" />
          <Stat n={failed} label="missed" />
        </div>
        <Analytics />
        <LongWatchHeatmap />
      </section>
      <Journal />
      <Settings />
    </div>
  )
}
