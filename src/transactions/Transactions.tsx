import { AlertCircle, ArrowUpRight, CalendarDays, Check, CheckSquare, Clock3, Coins, Download, MessageSquare, Plus, Search, ShieldCheck, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { EntryType } from '../lib/database.types'
import type { Announcement, BatchEvent, Member, LedgerEntry, EntryDraft, TransactionFilter } from '../lib/types'
import { MONTHLY_CONTRIBUTION, money, shortDate, currentMonth, today, displayMonth, displayName, downloadCsv } from '../lib/formatters'
import { Dialog } from '../components/Dialog'
import { MemberCell } from '../members/MembersView'
import { MonthPicker, PageHeading } from '../components/PageHeading'

function addMonths(ym: string, offset: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + offset, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export function Contributions({
  month, setMonth, members, entries, allEntries, announcement, pendingClaimsCount,
  search, setSearch, canEdit, busy, onRecord, onBulkRecord, onDelete, onOpenApprovals,
}: {
  month: string
  setMonth: (value: string) => void
  members: Member[]
  entries: LedgerEntry[]
  allEntries?: LedgerEntry[]
  announcement?: Announcement | null
  pendingClaimsCount?: number
  search: string
  setSearch: (value: string) => void
  canEdit: boolean
  busy?: boolean
  onRecord: (type?: EntryType, memberId?: string | null) => void
  onBulkRecord?: (drafts: EntryDraft[]) => Promise<void>
  onDelete: (entry: LedgerEntry) => void
  onOpenApprovals?: () => void
}) {
  const [filterState, setFilterState] = useState<'all' | 'unpaid' | 'paid'>('all')
  const [copyToast, setCopyToast] = useState('')
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const paidByMember = new Map(entries.filter((entry) => entry.entry_type === 'monthly' && entry.member_id).map((entry) => [entry.member_id, entry]))
  const selectedYear = month.slice(0, 4)
  const yearPaidCountByMember = new Map<string, number>()
  if (allEntries) {
    for (const e of allEntries) {
      if (e.entry_type === 'monthly' && e.member_id && e.period_month?.startsWith(selectedYear)) {
        yearPaidCountByMember.set(e.member_id, (yearPaidCountByMember.get(e.member_id) ?? 0) + 1)
      }
    }
  }

  const paidTotal = entries.filter((entry) => entry.entry_type === 'monthly').reduce((sum, entry) => sum + Number(entry.amount), 0)
  const paidCount = paidByMember.size
  const dueCount = Math.max(0, members.length - paidCount)

  const filtered = members.filter((member) => {
    const isPaid = paidByMember.has(member.id)
    if (filterState === 'unpaid' && isPaid) return false
    if (filterState === 'paid' && !isPaid) return false

    return (
      member.full_name.toLowerCase().includes(search.toLowerCase())
      || String(member.registration_number).includes(search.trim().replace(/^#/, ''))
    )
  })

  const visibleUnpaid = filtered.filter((m) => !paidByMember.has(m.id))
  const allVisibleUnpaidSelected = visibleUnpaid.length > 0 && visibleUnpaid.every((m) => selectedIds.has(m.id))

  function toggleSelect(memberId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return next
    })
  }

  function toggleSelectAllUnpaid() {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allVisibleUnpaidSelected) {
        for (const m of visibleUnpaid) next.delete(m.id)
      } else {
        for (const m of visibleUnpaid) next.add(m.id)
      }
      return next
    })
  }

  async function handleSaveBulk() {
    if (!onBulkRecord || selectedIds.size === 0) return
    const drafts: EntryDraft[] = Array.from(selectedIds)
      .filter((id) => !paidByMember.has(id))
      .map((memberId) => ({
        entry_type: 'monthly',
        amount: MONTHLY_CONTRIBUTION,
        member_id: memberId,
        period_month: `${month}-01`,
        event_name: null,
        event_id: null,
        notes: 'Bulk recorded',
        entry_date: today(),
      }))

    if (drafts.length === 0) return
    await onBulkRecord(drafts)
    setSelectedIds(new Set())
    setBulkMode(false)
    setCopyToast(`Recorded ${drafts.length} monthly payments for ${displayMonth(month)}!`)
    setTimeout(() => setCopyToast(''), 3500)
  }

  function copyWhatsAppReminder() {
    const unpaidMembers = members.filter((m) => !paidByMember.has(m.id))
    if (unpaidMembers.length === 0) {
      setCopyToast('All members have paid for this month!')
      setTimeout(() => setCopyToast(''), 3000)
      return
    }
    const lines = [
      `*Batchfund Reminder — ${displayMonth(month)}*`,
      `Standard contribution: ${money.format(MONTHLY_CONTRIBUTION)}`,
      '',
      `Pending members (${unpaidMembers.length}):`,
      ...unpaidMembers.map((m) => `• #${m.registration_number} ${m.full_name}`),
    ]
    if (announcement?.bank_details) {
      lines.push('', '*Payment / Bank Details:*', announcement.bank_details)
    }
    lines.push('', 'Please send your contribution or submit payment proof in the Batchfund app. Thank you!')

    void navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopyToast(`Copied WhatsApp reminder for ${unpaidMembers.length} unpaid members!`)
      setTimeout(() => setCopyToast(''), 3500)
    })
  }

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRATOR VIEW · MONTH BY MONTH"
        title="Contributions"
        detail="Track and record who has contributed for the month. Unpaid member records are restricted to administrators."
        action={<MonthPicker month={month} setMonth={setMonth} />}
      />

      {copyToast && (
        <div className="toast-notification" role="status">
          <Check size={16} />
          <span>{copyToast}</span>
        </div>
      )}

      {pendingClaimsCount && pendingClaimsCount > 0 ? (
        <div className="admin-unpaid-banner claims-alert-banner">
          <div className="unpaid-banner-left">
            <span className="unpaid-icon-wrap"><Clock3 size={18} /></span>
            <div>
              <strong>{pendingClaimsCount} member payment {pendingClaimsCount === 1 ? 'proof' : 'proofs'} awaiting verification</strong>
              <span>Review submitted transfer references and approve to record them automatically.</span>
            </div>
          </div>
          {onOpenApprovals && (
            <button className="button button-secondary unpaid-banner-btn" onClick={onOpenApprovals}>
              Review proofs
            </button>
          )}
        </div>
      ) : null}

      <section className="contribution-summary">
        <div><span>Collected this month</span><strong>{money.format(paidTotal)}</strong></div>
        <div><span>Members paid</span><strong>{paidCount}<small> / {members.length}</small></strong></div>
        <div><span>Still pending</span><strong className={dueCount ? 'pending-number' : ''}>{dueCount}</strong></div>
        <div className="contribution-target"><span>Standard contribution</span><strong>{money.format(MONTHLY_CONTRIBUTION)} <small>/ month</small></strong></div>
      </section>

      <section className="panel data-panel">
        <div className="table-toolbar">
          <div>
            <h2>Member monthly payments</h2>
            <span>{displayMonth(month)} · Admin review</span>
          </div>
          <div className="toolbar-actions">
            <label className="search-field">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a member" />
            </label>

            <div className="filter-tabs" role="group" aria-label="Filter payment status">
              <button
                className={filterState === 'all' ? 'filter-tab-active' : ''}
                onClick={() => setFilterState('all')}
              >
                All ({members.length})
              </button>
              <button
                className={`filter-unpaid-tab ${filterState === 'unpaid' ? 'filter-tab-active filter-tab-unpaid-active' : ''}`}
                onClick={() => setFilterState('unpaid')}
              >
                <AlertCircle size={13} /> Unpaid ({dueCount})
              </button>
              <button
                className={filterState === 'paid' ? 'filter-tab-active' : ''}
                onClick={() => setFilterState('paid')}
              >
                Paid ({paidCount})
              </button>
            </div>

            {canEdit && onBulkRecord && dueCount > 0 && (
              <button
                className={`button ${bulkMode ? 'button-primary' : 'button-secondary'} copy-unpaid-btn`}
                onClick={() => {
                  setBulkMode(!bulkMode)
                  setSelectedIds(new Set())
                }}
              >
                <CheckSquare size={15} />
                <span>{bulkMode ? 'Cancel bulk' : 'Bulk check-off'}</span>
              </button>
            )}

            {dueCount > 0 && (
              <button
                className="button button-secondary copy-unpaid-btn"
                title="Copy formatted WhatsApp reminder with unpaid members & bank details"
                onClick={copyWhatsAppReminder}
              >
                <MessageSquare size={15} />
                <span>WhatsApp reminder</span>
              </button>
            )}

            <button
              className="icon-button download-button"
              title="Download contributions as CSV"
              onClick={() => downloadCsv(`contributions-${month}.csv`, ['Registration', 'Member', 'Status', 'Amount LKR'], members.map((member) => {
                const entry = paidByMember.get(member.id)
                return [member.registration_number, member.full_name, entry ? 'Paid' : 'Pending', entry?.amount ?? '']
              }))}
            >
              <Download size={17} />
            </button>
          </div>
        </div>

        {bulkMode && (
          <div className="bulk-action-bar">
            <label className="bulk-select-all">
              <input
                type="checkbox"
                checked={allVisibleUnpaidSelected}
                onChange={toggleSelectAllUnpaid}
              />
              <span>Select all unpaid ({visibleUnpaid.length})</span>
            </label>
            <div className="bulk-action-right">
              <span className="bulk-summary-text">
                <strong>{selectedIds.size}</strong> selected · {money.format(selectedIds.size * MONTHLY_CONTRIBUTION)}
              </span>
              <button
                className="button button-primary"
                disabled={busy || selectedIds.size === 0}
                onClick={() => void handleSaveBulk()}
              >
                <Check size={15} /> {busy ? 'Recording…' : `Record ${selectedIds.size} payments`}
              </button>
            </div>
          </div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                {bulkMode && <th style={{ width: 42 }} />}
                <th>MEMBER</th>
                <th>REG. NO.</th>
                {allEntries && <th>{selectedYear}</th>}
                <th>AMOUNT</th>
                <th>STATUS</th>
                <th>DATE PAID</th>
                {canEdit && <th />}
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => {
                const entry = paidByMember.get(member.id)
                const yearCount = yearPaidCountByMember.get(member.id) ?? 0
                const isSelected = selectedIds.has(member.id)

                return (
                  <tr key={member.id} className={!entry ? 'row-pending' : ''}>
                    {bulkMode && (
                      <td>
                        {!entry && (
                          <input
                            type="checkbox"
                            className="bulk-checkbox"
                            aria-label={`Select ${member.full_name}`}
                            checked={isSelected}
                            onChange={() => toggleSelect(member.id)}
                          />
                        )}
                      </td>
                    )}
                    <td><MemberCell member={member} /></td>
                    <td><span className="registration-tag">#{member.registration_number}</span></td>
                    {allEntries && (
                      <td>
                        <span className="year-count-pill" title={`${yearCount} months paid in ${selectedYear}`}>
                          {yearCount}/12 mo
                        </span>
                      </td>
                    )}
                    <td>{entry ? money.format(Number(entry.amount)) : <span className="muted-cell">—</span>}</td>
                    <td>
                      <span className={`status-pill ${entry ? 'status-paid' : 'status-pending'}`}>
                        <i />{entry ? 'Paid' : 'Pending'}
                      </span>
                    </td>
                    <td>{entry ? shortDate.format(new Date(`${entry.entry_date}T00:00:00`)) : <span className="muted-cell">—</span>}</td>
                    {canEdit && (
                      <td className="table-action-cell">
                        {entry ? (
                          <button className="small-action remove-payment" onClick={() => onDelete(entry)} title="Remove payment record">
                            <X size={14} />
                          </button>
                        ) : (
                          <button className="small-action record-payment-action" onClick={() => onRecord('monthly', member.id)}>
                            <Plus size={14} />Record
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={(canEdit ? 6 : 5) + (bulkMode ? 1 : 0) + (allEntries ? 1 : 0)} className="table-empty">
                    {filterState === 'unpaid'
                      ? 'Awesome! All members have paid for this month.'
                      : search
                        ? 'No members match your search.'
                        : 'No active members found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Showing {filtered.length} of {members.length} active members</span>
          <span>
            {dueCount === 0 && members.length
              ? <><Check size={14} /> All caught up</>
              : `${dueCount} ${dueCount === 1 ? 'member' : 'members'} pending`}
          </span>
        </div>
      </section>
    </>
  )
}

export function Transactions({
  entries, members, filter, setFilter, canEdit, onAdd, onDelete,
}: {
  entries: LedgerEntry[]
  members: Member[]
  filter: TransactionFilter
  setFilter: (filter: TransactionFilter) => void
  canEdit: boolean
  onAdd: (type?: EntryType, memberId?: string | null) => void
  onDelete: (entry: LedgerEntry) => void
}) {
  const visible = entries.filter((entry) => filter === 'all' || entry.entry_type === filter)
  return (
    <>
      <PageHeading eyebrow="EVERY RUPEE, ACCOUNTED FOR" title="Transactions" detail="Monthly contributions, event collections and expenses in one ledger." action={canEdit ? <button className="button button-primary" onClick={() => onAdd('event')}><Plus size={16} />Add transaction</button> : undefined} />
      <section className="transaction-totals">
        <div><span>Monthly fund</span><strong>{money.format(entries.filter((entry) => entry.entry_type === 'monthly').reduce((sum, entry) => sum + Number(entry.amount), 0))}</strong><small>Contributions</small></div>
        <div><span>Event collections</span><strong>{money.format(entries.filter((entry) => entry.entry_type === 'event').reduce((sum, entry) => sum + Number(entry.amount), 0))}</strong><small>Separate category</small></div>
        <div><span>Expenses</span><strong className="expense-number">{money.format(entries.filter((entry) => entry.entry_type === 'expense').reduce((sum, entry) => sum + Number(entry.amount), 0))}</strong><small>Withdrawals &amp; spending</small></div>
      </section>
      <section className="panel data-panel transaction-table-panel">
        <div className="table-toolbar">
          <div><h2>All transactions</h2><span>{visible.length} records · newest first</span></div>
          <div className="toolbar-actions">
            <div className="filter-tabs" role="group" aria-label="Filter transactions">{(['all', 'event', 'expense'] as const).map((option) => <button key={option} className={filter === option ? 'filter-tab-active' : ''} onClick={() => setFilter(option)}>{option === 'all' ? 'All' : option === 'event' ? 'Events' : 'Expenses'}</button>)}</div>
            <button
              className="icon-button download-button"
              title="Download transactions ledger as CSV"
              onClick={() => downloadCsv(
                `transactions-${filter}.csv`,
                ['Date', 'Type', 'Title / Member', 'Notes', 'Amount LKR'],
                visible.map((entry) => [
                  entry.entry_date,
                  entry.entry_type,
                  entry.entry_type === 'monthly' ? (displayName(entry, members) ?? 'Member') : (entry.event_name ?? ''),
                  entry.notes ?? '',
                  entry.entry_type === 'expense' ? `-${entry.amount}` : entry.amount,
                ]),
              )}
            >
              <Download size={17} />
            </button>
          </div>
        </div>
        <div className="activity-list transaction-activity">
          {visible.map((entry) => <TransactionRow key={entry.id} entry={entry} memberName={displayName(entry, members)} canDelete={canEdit} onDelete={onDelete} />)}
          {visible.length === 0 && <div className="table-empty transaction-empty">No transactions here yet.</div>}
        </div>
      </section>
      <div className="ledger-note"><ShieldCheck size={16} /><span>Event collections are listed separately and included in the available balance.</span></div>
    </>
  )
}

export function TransactionRow({
  entry, memberName, canDelete, onDelete,
}: {
  entry: LedgerEntry
  memberName: string | null
  canDelete: boolean
  onDelete: (entry: LedgerEntry) => void
}) {
  const isExpense = entry.entry_type === 'expense'
  const label = entry.entry_type === 'monthly' ? 'Monthly contribution' : entry.entry_type === 'event' ? entry.event_name || 'Event collection' : entry.event_name || 'Expense'
  const detail = entry.entry_type === 'monthly' ? memberName || 'Batch member' : [memberName, entry.notes].filter(Boolean).join(' · ') || (entry.entry_type === 'event' ? 'Batch event' : 'Fund expense')
  return (
    <div className="activity-row">
      <span className={`activity-icon ${entry.entry_type === 'monthly' ? 'activity-income' : isExpense ? 'activity-expense' : 'activity-event'}`}>{entry.entry_type === 'monthly' ? <Coins size={17} /> : isExpense ? <ArrowUpRight size={17} /> : <CalendarDays size={17} />}</span>
      <div className="activity-description"><strong>{label}</strong><span>{detail}</span></div>
      <span className="activity-date"><Clock3 size={13} />{shortDate.format(new Date(`${entry.entry_date}T00:00:00`))}</span>
      <strong className={`activity-amount ${isExpense ? 'expense-number' : ''}`}>{isExpense ? '− ' : '+ '}{money.format(Number(entry.amount))}</strong>
      {canDelete && <button className="small-action remove-payment activity-delete" title="Delete transaction" onClick={() => onDelete(entry)}><X size={14} /></button>}
    </div>
  )
}

export function EntryDialog({
  members, events, defaults, busy, onClose, onSubmit, onBulkSubmit,
}: {
  members: Member[]
  events?: BatchEvent[]
  defaults: Partial<EntryDraft>
  busy: boolean
  onClose: () => void
  onSubmit: (draft: EntryDraft) => Promise<void>
  onBulkSubmit?: (drafts: EntryDraft[]) => Promise<void>
}) {
  const [type, setType] = useState<EntryType>(defaults.entry_type ?? 'monthly')
  const [memberId, setMemberId] = useState(defaults.member_id ?? '')
  const [amount, setAmount] = useState(String(defaults.amount ?? 0))
  const [month, setMonth] = useState((defaults.period_month ?? `${currentMonth()}-01`).slice(0, 7))
  const [monthCount, setMonthCount] = useState(1)
  const [entryDate, setEntryDate] = useState(defaults.entry_date ?? today())
  const [eventId, setEventId] = useState(defaults.event_id ?? '')
  const [eventName, setEventName] = useState(defaults.event_name ?? '')
  const [notes, setNotes] = useState(defaults.notes ?? '')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return

    if (type === 'monthly' && monthCount > 1 && onBulkSubmit) {
      const drafts: EntryDraft[] = Array.from({ length: monthCount }, (_, index) => ({
        entry_type: 'monthly',
        amount: numericAmount,
        member_id: memberId,
        period_month: addMonths(month, index),
        event_id: null,
        event_name: null,
        notes: notes.trim() || (monthCount > 1 ? `Multi-month payment (${monthCount} mo)` : null),
        entry_date: entryDate,
      }))
      await onBulkSubmit(drafts)
      return
    }

    // If event selected from dropdown, sync name
    let finalEventName = eventName.trim()
    if (eventId && events) {
      const matched = events.find((ev) => ev.id === eventId)
      if (matched) finalEventName = matched.title
    }

    await onSubmit({
      entry_type: type,
      amount: numericAmount,
      member_id: type === 'monthly' ? memberId : memberId || null,
      period_month: type === 'monthly' ? `${month}-01` : null,
      event_id: type === 'monthly' ? null : eventId || null,
      event_name: type === 'monthly' ? null : finalEventName || null,
      notes: notes.trim() || null,
      entry_date: entryDate,
    })
  }

  return (
    <Dialog title={type === 'monthly' ? 'Record a contribution' : type === 'event' ? 'Add an event collection' : 'Record an expense'} subtitle="This update will be shared with everyone in the workspace." onClose={onClose}>
      <form className="dialog-form" onSubmit={submit}>
        <label>Record type<select value={type} onChange={(event) => setType(event.target.value as EntryType)}><option value="monthly">Monthly contribution</option><option value="event">Event collection</option><option value="expense">Expense / withdrawal</option></select></label>
        {type === 'monthly' && <label>Member<select value={memberId} onChange={(event) => setMemberId(event.target.value)} required><option value="">Select a member</option>{members.map((member) => <option key={member.id} value={member.id}>#{member.registration_number} · {member.full_name}</option>)}</select></label>}
        {type !== 'monthly' && <label>Member <span className="optional-label">optional</span><select value={memberId} onChange={(event) => setMemberId(event.target.value)}><option value="">No specific member</option>{members.map((member) => <option key={member.id} value={member.id}>#{member.registration_number} · {member.full_name}</option>)}</select></label>}
        
        {type !== 'monthly' && events && events.length > 0 && (
          <label>
            Linked event <span className="optional-label">optional</span>
            <select
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value)
                const found = events.find((ev) => ev.id === e.target.value)
                if (found) setEventName(found.title)
              }}
            >
              <option value="">Custom event name / General</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </label>
        )}

        {type !== 'monthly' && (!eventId || !events || events.length === 0) && (
          <label>
            {type === 'event' ? 'Event name' : 'Expense description'}
            <input value={eventName} onChange={(event) => setEventName(event.target.value)} placeholder={type === 'event' ? 'e.g. Batch trip' : 'e.g. Venue deposit'} required maxLength={120} />
          </label>
        )}

        <div className="form-two-col">
          <label>Amount per {type === 'monthly' ? 'month ' : ''}(LKR)<input type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
          {type === 'monthly' ? <label>Starting month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} required /></label> : <label>Date<input type="date" value={entryDate} onChange={(event) => setEntryDate(event.target.value)} required /></label>}
        </div>

        {type === 'monthly' && onBulkSubmit && (
          <label>
            Months to record
            <select value={monthCount} onChange={(e) => setMonthCount(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 12].map((count) => (
                <option key={count} value={count}>
                  {count === 1 ? '1 month (single)' : `${count} consecutive months (${money.format((Number(amount) || 0) * count)} total)`}
                </option>
              ))}
            </select>
          </label>
        )}

        {type !== 'monthly' && <label>Note <span className="optional-label">optional</span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add a little context…" maxLength={500} /></label>}
        {type === 'monthly' && <p className="field-note">Standard contribution is LKR {MONTHLY_CONTRIBUTION.toLocaleString('en-LK')}. Adjust the amount or select multiple months for advance payments.</p>}
        <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : <><Check size={15} />Save record</>}</button></div>
      </form>
    </Dialog>
  )
}

