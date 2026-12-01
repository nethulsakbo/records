import { Check, Copy, Edit3, Megaphone, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Announcement, AnnouncementDraft } from '../lib/types'
import { Dialog } from '../components/Dialog'

export function AnnouncementBanner({
  announcement,
  canEdit,
  busy,
  onSave,
  onClear,
}: {
  announcement: Announcement | null
  canEdit: boolean
  busy?: boolean
  onSave: (draft: AnnouncementDraft) => Promise<void>
  onClear: (id: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)

  if (!announcement && !canEdit) return null

  function copyBankDetails() {
    if (!announcement?.bank_details) return
    void navigator.clipboard.writeText(announcement.bank_details).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  return (
    <>
      {announcement ? (
        <section className="announcement-banner" aria-label="Batch announcement">
          <div className="announcement-left">
            <span className="announcement-icon"><Megaphone size={18} /></span>
            <div className="announcement-copy">
              <div className="announcement-title-row">
                <span className="announcement-tag">BATCH NOTICE</span>
                <strong>{announcement.title}</strong>
              </div>
              {announcement.body && <p>{announcement.body}</p>}
              {announcement.bank_details && (
                <div className="bank-details-chip">
                  <div>
                    <small>PAYMENT / BANK DETAILS</small>
                    <code>{announcement.bank_details}</code>
                  </div>
                  <button type="button" className="small-action" onClick={copyBankDetails}>
                    {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                  </button>
                </div>
              )}
            </div>
          </div>
          {canEdit && (
            <div className="announcement-actions">
              <button className="icon-button" title="Edit notice & bank details" onClick={() => setEditing(true)}>
                <Edit3 size={15} />
              </button>
              <button
                className="icon-button icon-button-danger"
                title="Clear notice"
                onClick={() => {
                  if (window.confirm('Remove the current batch notice?')) {
                    void onClear(announcement.id)
                  }
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </section>
      ) : canEdit ? (
        <div className="announcement-empty-bar">
          <span><Megaphone size={15} /> Share a pinned notice or bank transfer details with all batch members.</span>
          <button className="button button-secondary" onClick={() => setEditing(true)}>
            <Plus size={14} /> Post notice / bank details
          </button>
        </div>
      ) : null}

      {editing && (
        <AnnouncementDialog
          initial={announcement}
          busy={Boolean(busy)}
          onClose={() => setEditing(false)}
          onSubmit={async (draft) => {
            await onSave(draft)
            setEditing(false)
          }}
        />
      )}
    </>
  )
}

function AnnouncementDialog({
  initial,
  busy,
  onClose,
  onSubmit,
}: {
  initial: Announcement | null
  busy: boolean
  onClose: () => void
  onSubmit: (draft: AnnouncementDraft) => Promise<void>
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [bankDetails, setBankDetails] = useState(initial?.bank_details ?? '')

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim()) return
    await onSubmit({
      title: title.trim(),
      body: body.trim() || null,
      bank_details: bankDetails.trim() || null,
    })
  }

  return (
    <Dialog
      title={initial ? 'Update batch notice' : 'Post a batch notice'}
      subtitle="Visible on both admin and member dashboards. Include bank details so members can easily pay and submit proof."
      onClose={onClose}
    >
      <form className="dialog-form" onSubmit={handleSubmit}>
        <label>
          Notice headline
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Monthly collection due by 25th"
            autoFocus
            required
            maxLength={120}
          />
        </label>
        <label>
          Message <span className="optional-label">optional</span>
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="e.g. Please transfer LKR 500 and submit your reference number below."
            maxLength={400}
          />
        </label>
        <label>
          Bank / Transfer details <span className="optional-label">optional</span>
          <textarea
            rows={2}
            value={bankDetails}
            onChange={(e) => setBankDetails(e.target.value)}
            placeholder="e.g. BOC · Acc: 12345678 · Branch: Moratuwa · Name: Batch Fund"
            maxLength={300}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy || !title.trim()}>
            {busy ? 'Saving…' : <><Check size={15} /> Publish notice</>}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
