import type { AppRole, EntryType } from './database.types'

export type Member = {
  id: string
  registration_number: number
  full_name: string
  is_active: boolean
  created_at: string
}

export type UserProfile = {
  id: string
  email: string
  registration_number: number | null
  role: AppRole
  created_at: string
}

export type PendingUser = {
  id: string
  email: string
  registration_number: number | null
  full_name?: string | null
  created_at: string
}

export type BatchEvent = {
  id: string
  title: string
  description: string | null
  event_date: string
  target_amount: number
  created_by?: string
  created_at: string
}

export type EventDraft = {
  title: string
  description: string | null
  event_date: string
  target_amount: number
}

export type LedgerEntry = {
  id: string
  entry_type: EntryType
  amount: number
  member_id: string | null
  period_month: string | null
  event_name: string | null
  event_id?: string | null
  notes: string | null
  entry_date: string
  created_by: string
  created_at: string
}

export type FundOverviewSummary = {
  active_members: number
  monthly_total: number
  event_total: number
  monthly_paid_members: number
  total_contributions: number
  total_events: number
  total_expenses: number
  balance: number
}

export type EntryDraft = {
  entry_type: EntryType
  amount: number
  member_id: string | null
  period_month: string | null
  event_name: string | null
  event_id?: string | null
  notes: string | null
  entry_date: string
}

export type MonthlyCashflowPoint = {
  month: string
  monthly_total: number
  event_total: number
  expense_total: number
}

export type PaymentClaimStatus = 'pending' | 'approved' | 'rejected'

export type PaymentClaim = {
  id: string
  user_id: string
  member_id: string
  period_month: string
  amount: number
  reference_note: string | null
  status: PaymentClaimStatus
  reviewed_by: string | null
  created_at: string
}

export type PaymentClaimDraft = {
  member_id: string
  period_month: string
  amount: number
  reference_note: string | null
}

export type Announcement = {
  id: string
  title: string
  body: string | null
  bank_details: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
}

export type AnnouncementDraft = {
  title: string
  body: string | null
  bank_details: string | null
}

export type Tab = 'overview' | 'events' | 'contributions' | 'members' | 'transactions' | 'approvals' | 'roles'

export type TransactionFilter = 'all' | 'event' | 'expense'
