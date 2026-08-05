'use client';

import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  REJECTION_DESCRIPTION_MAX,
  REJECTION_REASON_OPTIONS,
} from '@/data/rejection-reasons';

import { ModerationChevronIcon } from './ModerationIcons';
import styles from './reject-submission.module.css';

export type RejectSubmissionPayload = {
  reason: string;
  description: string;
};

type RejectSubmissionPopupProps = {
  open: boolean;
  title?: string;
  onClose: () => void;
  onSubmit: (payload: RejectSubmissionPayload) => void | Promise<void>;
  /** Disables Submit / Cancel while the parent await is in flight. */
  submitting?: boolean;
};

export function RejectSubmissionPopup({
  open,
  title = 'Reject Submission',
  onClose,
  onSubmit,
  submitting = false,
}: RejectSubmissionPopupProps) {
  const titleId = useId();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const busy = submitting || localSubmitting;

  useEffect(() => {
    if (!open) return;
    setReason('');
    setDescription('');
    setTouched(false);
    setLocalSubmitting(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  const canSubmit = Boolean(reason.trim());

  function handleSubmit() {
    setTouched(true);
    if (!reason.trim() || busy) return;
    setLocalSubmitting(true);
    void Promise.resolve(
      onSubmit({
        reason: reason.trim(),
        description: description.trim(),
      }),
    ).finally(() => {
      setLocalSubmitting(false);
    });
  }

  return createPortal(
    <div
      className={styles.overlay}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <p className={styles.subtitle}>
            This submission will not be published. Please provide a clear reason
            so the contributor understands why it was rejected.
          </p>
        </header>

        <div className={styles.body}>
          <label className={styles.field}>
            <span className={styles.label}>Reason for Rejection</span>
            <span className={styles.selectWrap}>
              <select
                className={`${styles.select} ${!reason ? styles.selectPlaceholder : ''}`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                aria-invalid={touched && !reason}
                disabled={busy}
              >
                <option value="">Select reason</option>
                {REJECTION_REASON_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <ModerationChevronIcon className={styles.selectIcon} />
            </span>
            {touched && !reason ? (
              <span className={styles.error} role="alert">
                Please select a reason.
              </span>
            ) : null}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Category Description</span>
            <textarea
              className={styles.textarea}
              value={description}
              maxLength={REJECTION_DESCRIPTION_MAX}
              placeholder="Explain why this submission has been rejected and what prevented it from meeting the publishing guidelines."
              onChange={(event) => setDescription(event.target.value)}
              rows={5}
              disabled={busy}
            />
            <span className={styles.counter}>
              {description.length}/{REJECTION_DESCRIPTION_MAX}
            </span>
          </label>
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.cancelBtn}`}
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.submitBtn}`}
            onClick={handleSubmit}
            disabled={busy || (!canSubmit && touched)}
            aria-busy={busy || undefined}
          >
            {busy ? 'Submitting…' : 'Submit'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
