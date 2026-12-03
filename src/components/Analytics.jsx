/* Archive Analytics — 30-day historical telemetry with a reactive
   verdict that motivates or terrifies based on recent discipline. */
import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import { useStore, build30DaySeries } from '../store'
import Panel from './Panel'

function verdict(series) {
  const last7 = series.slice(-7).reduce((s, d) => s + d.points, 0)
  const prev7 = series.slice(-14, -7).reduce((s, d) => s + d.points, 0)
  const activeDays = series.slice(-7).filter((d) => d.count > 0).length

  if (last7 === 0)
    return {
      tone: 'blood',
      text: 'Nothing done this week. Not one task. Start today.',
    }
  if (last7 < prev7 * 0.6)
    return {
      tone: 'blood',
      text: 'Your numbers are falling this week. You are slipping.',
    }
  if (last7 > prev7 * 1.25 || activeDays >= 6)
    return {
      tone: 'gold',
      text: 'Strong week. Keep the pace. Do not get comfortable.',
    }
  return {
    tone: 'bone',
    text: 'Steady. Steady is not enough. Push.',
  }
}

const TONE_COLOR = { gold: '#e0412f', blood: '#d62516', bone: '#d9c6c2' }

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass border-gold/50 px-3 py-2">
      <div className="font-display text-[10px] text-ash">{label}</div>
      <div className="text-[13px] text-gold">{payload[0].value} XP</div>
      <div className="text-[11px] text-ash">{payload[0].payload.count} tasks</div>
    </div>
  )
}

export default function Analytics() {
  const log = useStore((s) => s.completionLog)
  const series = useMemo(() => build30DaySeries(log), [log])
  const v = verdict(series)
  const total30 = series.reduce((s, d) => s + d.points, 0)
  const best = series.reduce((m, d) => Math.max(m, d.points), 0)

  return (
    <Panel
      title="Last 30 days"
      right={`${total30} XP`}
      className="col-span-12"
    >
      <div
        className="mb-3 border-l-2 px-4 py-2.5 text-[15.5px] leading-snug"
        style={{ borderColor: TONE_COLOR[v.tone], color: v.tone === 'bone' ? '#f3e7e4' : TONE_COLOR[v.tone] }}
      >
        “{v.text}”
        <span className="mt-1 block font-display text-[9px] text-ash">
          — Voss
        </span>
      </div>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="goldFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D73423" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#D73423" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1d1d2a" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#6a6759', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              interval={4}
              axisLine={{ stroke: '#1d1d2a' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#6a6759', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              width={34}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#D73423', strokeOpacity: 0.3 }} />
            <Area
              type="monotone"
              dataKey="points"
              stroke="#D73423"
              strokeWidth={2}
              fill="url(#goldFade)"
              dot={false}
              activeDot={{ r: 4, fill: '#ff8a4d', stroke: '#050505' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 flex justify-between font-display text-[10px] text-ash">
        <span>Best day · {best} XP</span>
        <span>Daily average · {Math.round(total30 / 30)} XP</span>
      </div>

    </Panel>
  )
}
