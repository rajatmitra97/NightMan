/* Features that left the screen (locks, the Beacon, the Wager) are switched
   off here for saves that still carry their live state. Pure and idempotent.
   Stored fields stay: they are neutralised, never deleted. */
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

export function retireFeatures(state) {
  if (!isObj(state)) return state
  const out = { ...state }
  if (Array.isArray(out.tasks))
    out.tasks = out.tasks.map((t) => (isObj(t) && t.locked ? { ...t, locked: false, penalized: true } : t))
  if ('signal' in out) out.signal = null
  if ('wager' in out) out.wager = null
  if ('mode' in out) out.mode = 'mask' // one theme now; the Day Self is retired
  return out
}
