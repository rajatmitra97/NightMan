/* Top bar: emblem and name on the left, the three tabs as pills (desktop).
   On phones the tabs live in BottomNav instead. */
import { Bell, BellOff } from 'lucide-react'
import { useStore } from '../../store'
import { TABS } from '../../constants'
import Emblem from '../Emblem'

export default function TopNav({ activeTab }) {
  const me = useStore((s) => s.identity)
  const openIdentity = useStore((s) => s.openIdentity)
  const setTab = useStore((s) => s.setTab)
  const notifyPermission = useStore((s) => s.notifyPermission)
  const requestNotify = useStore((s) => s.requestNotify)
  const granted = notifyPermission === 'granted'

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[960px] items-center gap-3 px-4">
        <button
          type="button"
          onClick={openIdentity}
          title="Change your alter ego"
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-xl pr-2 text-left"
        >
          <Emblem id={me.emblem} color={me.accent} size={28} />
          <span className="min-w-0">
            <span className="block font-display text-[18px] font-semibold leading-tight tracking-wide text-fg">Vigil</span>
            <span className="block truncate text-[12px] leading-tight text-muted">{me.name}</span>
          </span>
        </button>

        <nav className="ml-auto hidden items-center gap-1 rounded-full border border-line bg-card p-1 md:flex" aria-label="Tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={activeTab === t.id ? 'page' : undefined}
              className={`min-h-[36px] rounded-full px-4 text-[14px] font-medium transition-colors duration-150 ${
                activeTab === t.id ? 'bg-accent text-white' : 'text-muted hover:text-fg'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={requestNotify}
          title={granted ? 'Voss can reach you' : 'Let Voss notify you'}
          aria-label={granted ? 'Notifications on' : 'Turn on notifications'}
          className={`ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl md:ml-2 ${granted ? 'text-accent' : 'text-muted hover:text-fg'}`}
        >
          {granted ? <Bell size={18} /> : <BellOff size={18} />}
        </button>
      </div>
    </header>
  )
}
