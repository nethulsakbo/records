import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppRole, Database } from './database.types'
import type { AnnouncementDraft, EntryDraft, EventDraft, PaymentClaim, PaymentClaimDraft } from './types'
import { today } from './formatters'

export function recordLedgerEntry(
  client: SupabaseClient<Database>,
  draft: EntryDraft,
  userId: string,
) {
  return client.from('ledger_entries').insert({
    entry_type: draft.entry_type,
    amount: draft.amount,
    member_id: draft.member_id,
    period_month: draft.period_month,
    event_name: draft.event_name,
    event_id: draft.event_id ?? null,
    notes: draft.notes,
    entry_date: draft.entry_date,
    created_by: userId,
  })
}

export function createMember(
  client: SupabaseClient<Database>,
  registrationNumber: number,
  fullName: string,
) {
  return client.from('members').insert({
    registration_number: registrationNumber,
    full_name: fullName,
  })
}

export function setMemberActive(
  client: SupabaseClient<Database>,
  memberId: string,
  isActive: boolean,
) {
  return client.from('members').update({ is_active: isActive }).eq('id', memberId)
}

export async function approveUser(
  client: SupabaseClient<Database>,
  userId: string,
  registrationNumber?: number,
  fullName?: string,
) {
  if (registrationNumber && fullName) {
    // Check if member already exists; if not, create one
    const { data: existingMember } = await client
      .from('members')
      .select('id')
      .eq('registration_number', registrationNumber)
      .maybeSingle()

    if (!existingMember) {
      const { error: memberError } = await client.from('members').insert({
        registration_number: registrationNumber,
        full_name: fullName.trim(),
        is_active: true,
      })
      if (memberError && memberError.code !== '23505') {
        return { error: memberError }
      }
    }
  }

  return client.from('profiles').update({
    role: 'viewer',
    ...(registrationNumber === undefined ? {} : { registration_number: registrationNumber }),
  }).eq('id', userId)
}

export function rejectPendingUser(client: SupabaseClient<Database>, userId: string) {
  return client.from('profiles').delete().eq('id', userId)
}

export function setUserRole(
  client: SupabaseClient<Database>,
  userId: string,
  role: AppRole,
) {
  return client.from('profiles').update({ role }).eq('id', userId)
}

export function createBatchEvent(
  client: SupabaseClient<Database>,
  draft: EventDraft,
  userId: string,
) {
  return client.from('events').insert({
    title: draft.title.trim(),
    description: draft.description ? draft.description.trim() : null,
    event_date: draft.event_date,
    target_amount: draft.target_amount,
    created_by: userId,
  }).select().single()
}

export function updateBatchEvent(
  client: SupabaseClient<Database>,
  eventId: string,
  draft: Partial<EventDraft>,
) {
  return client.from('events').update({
    ...(draft.title !== undefined ? { title: draft.title.trim() } : {}),
    ...(draft.description !== undefined ? { description: draft.description ? draft.description.trim() : null } : {}),
    ...(draft.event_date !== undefined ? { event_date: draft.event_date } : {}),
    ...(draft.target_amount !== undefined ? { target_amount: draft.target_amount } : {}),
  }).eq('id', eventId)
}

export function removeBatchEvent(client: SupabaseClient<Database>, eventId: string) {
  return client.from('events').delete().eq('id', eventId)
}

export function removeLedgerEntry(client: SupabaseClient<Database>, entryId: string) {
  return client.from('ledger_entries').delete().eq('id', entryId)
}

export function recordBulkLedgerEntries(
  client: SupabaseClient<Database>,
  drafts: EntryDraft[],
  userId: string,
) {
  return client.from('ledger_entries').insert(
    drafts.map((draft) => ({
      entry_type: draft.entry_type,
      amount: draft.amount,
      member_id: draft.member_id,
      period_month: draft.period_month,
      event_name: draft.event_name,
      event_id: draft.event_id ?? null,
      notes: draft.notes,
      entry_date: draft.entry_date,
      created_by: userId,
    })),
  )
}

export function submitPaymentClaim(
  client: SupabaseClient<Database>,
  draft: PaymentClaimDraft,
  userId: string,
) {
  return client.from('payment_claims').insert({
    user_id: userId,
    member_id: draft.member_id,
    period_month: draft.period_month,
    amount: draft.amount,
    reference_note: draft.reference_note?.trim() || null,
    status: 'pending',
  })
}

export async function approvePaymentClaim(
  client: SupabaseClient<Database>,
  claim: PaymentClaim,
  adminUserId: string,
) {
  const { error: insertError } = await client.from('ledger_entries').insert({
    entry_type: 'monthly',
    amount: claim.amount,
    member_id: claim.member_id,
    period_month: claim.period_month,
    event_name: null,
    event_id: null,
    notes: claim.reference_note ? `Proof: ${claim.reference_note}` : 'Approved payment proof',
    entry_date: today(),
    created_by: adminUserId,
  })

  if (insertError && insertError.code !== '23505') {
    return { error: insertError }
  }

  return client
    .from('payment_claims')
    .update({ status: 'approved', reviewed_by: adminUserId })
    .eq('id', claim.id)
}

export function rejectPaymentClaim(
  client: SupabaseClient<Database>,
  claimId: string,
  adminUserId: string,
) {
  return client
    .from('payment_claims')
    .update({ status: 'rejected', reviewed_by: adminUserId })
    .eq('id', claimId)
}

export async function saveAnnouncement(
  client: SupabaseClient<Database>,
  draft: AnnouncementDraft,
  adminUserId: string,
) {
  await client.from('announcements').update({ is_active: false }).eq('is_active', true)
  return client
    .from('announcements')
    .insert({
      title: draft.title.trim(),
      body: draft.body?.trim() || null,
      bank_details: draft.bank_details?.trim() || null,
      is_active: true,
      created_by: adminUserId,
    })
    .select()
    .single()
}

export function clearAnnouncement(client: SupabaseClient<Database>, announcementId: string) {
  return client.from('announcements').update({ is_active: false }).eq('id', announcementId)
}
