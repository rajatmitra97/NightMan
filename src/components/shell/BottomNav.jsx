/* Phone navigation: the three tabs fixed to the bottom of the screen. */
import { Sun, Target, User } from 'lucide-react'
import { useStore } from '../../store'
import { TABS } from '../../constants'

const ICONS = { Sun, Target, User }

export default function BottomNav({ activeTab }) {
  const setTab = useStore((s) => s.setTab)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="Tabs"
    >
      <div className="grid grid-cols-3">
        {TABS.map((t) => {
          const Icon = ICONS[t.icon] || Sun
          const on = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={on ? 'page' : undefined}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${on ? 'text-accent' : 'text-muted'}`}
            >
              <Icon size={20} />
              {t.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
