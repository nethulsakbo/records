import { BarChart3 } from 'lucide-react'
import { useState } from 'react'
import type { MonthlyCashflowPoint } from '../lib/types'
import { displayMonth, money } from '../lib/formatters'

export function CashflowChart({ data }: { data: MonthlyCashflowPoint[] }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)

  if (data.length === 0) return null

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.monthly_total + d.event_total, d.expense_total)),
  )

  const selected = activeIdx !== null ? data[activeIdx] : data[data.length - 1]

  return (
    <section className="panel cashflow-panel" aria-label="Monthly cashflow trend">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">CASHFLOW TREND</span>
          <h2>Last {data.length} months</h2>
        </div>
        <div className="cashflow-legend">
          <span><i className="legend-dot green-dot" /> Monthly</span>
          <span><i className="legend-dot blue-dot" /> Events</span>
          <span><i className="legend-dot orange-dot" /> Expenses</span>
        </div>
      </div>

      {selected && (
        <div className="cashflow-selected-summary">
          <span className="cashflow-month-pill">
            <BarChart3 size={13} /> {displayMonth(selected.month)}
          </span>
          <div className="cashflow-selected-metrics">
            <span>Monthly: <strong>{money.format(selected.monthly_total)}</strong></span>
            <span>Events: <strong>{money.format(selected.event_total)}</strong></span>
            <span>Expenses: <strong className="expense-number">− {money.format(selected.expense_total)}</strong></span>
          </div>
        </div>
      )}

      <div className="cashflow-bars-wrap">
        {data.map((point, idx) => {
          const monthlyPct = Math.round((point.monthly_total / maxVal) * 100)
          const eventPct = Math.round((point.event_total / maxVal) * 100)
          const expensePct = Math.round((point.expense_total / maxVal) * 100)
          const shortMonth = new Date(`${point.month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' })
          const isSelected = (activeIdx ?? data.length - 1) === idx

          return (
            <button
              key={point.month}
              type="button"
              className={`cashflow-col ${isSelected ? 'cashflow-col-active' : ''}`}
              onClick={() => setActiveIdx(idx)}
              onMouseEnter={() => setActiveIdx(idx)}
              title={`${displayMonth(point.month)}: Monthly ${money.format(point.monthly_total)}, Events ${money.format(point.event_total)}, Expenses ${money.format(point.expense_total)}`}
            >
              <div className="cashflow-bar-pair">
                <div className="cashflow-bar-stack" title="Inflow (Monthly + Events)">
                  <div
                    className="bar-segment bar-event"
                    style={{ height: `${Math.max(point.event_total > 0 ? 4 : 0, eventPct)}%` }}
                  />
                  <div
                    className="bar-segment bar-monthly"
                    style={{ height: `${Math.max(point.monthly_total > 0 ? 4 : 0, monthlyPct)}%` }}
                  />
                </div>
                <div className="cashflow-bar-stack" title="Expenses">
                  <div
                    className="bar-segment bar-expense"
                    style={{ height: `${Math.max(point.expense_total > 0 ? 4 : 0, expensePct)}%` }}
                  />
                </div>
              </div>
              <span className="cashflow-col-label">{shortMonth}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
