/* Settings: notifications, when the day ends, backup / restore / reset.
   Imports are validated and summarised before anything is replaced, and
   the current save is kept aside first (see importSave). */
import { useRef, useState } from 'react'
import { Download, Upload, Bell, Moon, AlertTriangle } from 'lucide-react'
import { useStore, initialData, todayKey } from '../../store'
import { NIGHT_ENDS_OPTIONS } from '../../constants'
import { readSaveText, downloadText } from '../../lib/saveFile'

const hh = (h) => `${String(h).padStart(2, '0')}:00`
const btn = 'flex min-h-[44px] items-center gap-2 rounded-xl border border-line px-4 text-[14px] font-medium text-fg hover:border-muted'

export default function Settings() {
  const exportSave = useStore((s) => s.exportSave)
  const importSave = useStore((s) => s.importSave)
  const hardReset = useStore((s) => s.hardReset)
  const pushToast = useStore((s) => s.pushToast)
  const nightEndsHour = useStore((s) => s.nightEndsHour)
  const setNightEndsHour = useStore((s) => s.setNightEndsHour)
  const notifyPermission = useStore((s) => s.notifyPermission)
  const requestNotify = useStore((s) => s.requestNotify)
  const fileRef = useRef(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [pending, setPending] = useState(null)

  const doImport = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const result = readSaveText(String(reader.result), initialData())
      if (!result.ok) pushToast('VOSS', `${result.error} Nothing was changed.`, 'blood')
      else setPending({ ...result, name: file.name })
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="text-[17px] font-semibold text-fg">Settings</h2>

      <div className="mt-4 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[15px] text-fg"><Bell size={16} /> Notifications</div>
            <p className="text-[13px] text-muted">So Voss can reach you when the app is in the background.</p>
          </div>
          {notifyPermission === 'granted' ? (
            <span className="text-[14px] text-success">On</span>
          ) : (
            <button type="button" onClick={requestNotify} className={btn}>Turn on</button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <label htmlFor="night-ends" className="flex items-center gap-2 text-[15px] text-fg"><Moon size={16} /> Your day ends at</label>
            <p className="text-[13px] text-muted">Work before {hh(nightEndsHour)} counts for the day before.</p>
          </div>
          <select
            id="night-ends"
            value={nightEndsHour}
            onChange={(e) => setNightEndsHour(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-line bg-bg px-3 text-[15px] text-fg"
          >
            {NIGHT_ENDS_OPTIONS.map((h) => (
              <option key={h} value={h}>{hh(h)}</option>
            ))}
          </select>
        </div>

        <div>
          <div className="text-[15px] text-fg">Backup</div>
          <p className="text-[13px] text-muted">Your record lives only in this browser. Backups are plain JSON, not encrypted.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => downloadText(`vigil-backup-${todayKey()}.json`, exportSave())} className={btn}>
              <Download size={16} /> Export
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className={btn}>
              <Upload size={16} /> Import
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={doImport} className="hidden" />
          </div>

          {pending && (
            <div className="mt-3 rounded-xl border border-line bg-card-raised p-3 text-[14px]">
              <div className="font-medium text-fg">{pending.name}</div>
              <div className="mt-1 text-muted">
                {pending.summary.openCases} open · {pending.summary.closedCases} done · streak {pending.summary.streak} · since {pending.summary.firstNight}
              </div>
              {pending.warnings.length > 0 && <div className="mt-1 text-danger">{pending.warnings.join(' · ')}</div>}
              <p className="mt-2 text-muted">This replaces your current record. The current save is kept aside first.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => { importSave(pending.data); setPending(null) }} className="min-h-[44px] rounded-xl bg-accent px-4 font-medium text-white hover:bg-accent-hover">
                  Replace my save
                </button>
                <button type="button" onClick={() => setPending(null)} className="min-h-[44px] px-3 text-muted hover:text-fg">Cancel</button>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-line pt-4">
          {!confirmReset ? (
            <button type="button" onClick={() => setConfirmReset(true)} className="flex min-h-[44px] items-center gap-2 text-[14px] text-muted hover:text-danger">
              <AlertTriangle size={16} /> Erase everything
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] text-danger">Erase your whole record? Export first. This cannot be undone.</span>
              <button type="button" onClick={() => { hardReset(); setConfirmReset(false) }} className="min-h-[44px] rounded-xl bg-danger px-4 text-[14px] font-medium text-white">
                Erase
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="min-h-[44px] px-3 text-[14px] text-muted">Cancel</button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
