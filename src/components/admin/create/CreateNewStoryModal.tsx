'use client';

import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';

import {
  ADMIN_CREATE_OPTIONS,
  type AdminCreateType,
} from '@/data/admin-create';

import styles from './create-story-modal.module.css';

type CreateNewStoryModalProps = {
  open: boolean;
  onClose: () => void;
};

function TypeIcon({ type }: { type: AdminCreateType }) {
  switch (type) {
    case 'written':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <path
            d="M8.5 3.5h5.2L17.5 7.3V19a1.5 1.5 0 0 1-1.5 1.5H8.5A1.5 1.5 0 0 1 7 19V5A1.5 1.5 0 0 1 8.5 3.5Z"
            fill="currentColor"
            opacity="0.35"
          />
          <path
            d="M6.5 5.5h7.2L17.5 9.3V20.5A1.5 1.5 0 0 1 16 22H6.5A1.5 1.5 0 0 1 5 20.5v-13A2 2 0 0 1 6.5 5.5Z"
            fill="currentColor"
          />
          <path
            d="M8 12.25h6M8 15h6M8 17.75h4"
            stroke="#fff"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'podcast':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M8.25 14.25v-4.5M12 16.5V7.5M15.75 14.25v-4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'reel':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="3" fill="currentColor" />
          <path d="m10.25 9.1 5.2 2.9-5.2 2.9V9.1Z" fill="#fff" />
        </svg>
      );
    case 'media':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" />
          <circle cx="9" cy="9.5" r="1.6" fill="#fff" />
          <path
            d="m4.5 16.5 4-3.5 2.8 2.2 3.2-2.8 5 4.1"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function CreateNewStoryModal({ open, onClose }: CreateNewStoryModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    dialogRef.current?.querySelector<HTMLElement>('button, a')?.focus();

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.overlay} role="presentation">
      <button
        type="button"
        className={styles.backdrop}
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className={styles.header}>
          <div className={styles.headerText}>
            <h2 id={titleId} className={styles.title}>
              Create New Story
            </h2>
            <p className={styles.subtitle}>
              Select the type of content you want to publish on MY Bharat.
            </p>
          </div>
          <button
            type="button"
            className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.closeBtn}`}
            onClick={onClose}
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="1.25" />
              <path
                d="m7 7 6 6M13 7l-6 6"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <ul className={styles.cardList}>
          {ADMIN_CREATE_OPTIONS.map((option) => (
            <li key={option.id}>
              <Link
                href={option.href}
                className={styles.card}
                onClick={onClose}
              >
                <div className={styles.iconWrap} aria-hidden="true">
                  <TypeIcon type={option.id} />
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardCopy}>
                    <h3 className={styles.cardTitle}>{option.title}</h3>
                    <p className={styles.cardDesc}>{option.description}</p>
                  </div>
                  <span className={styles.actionLink}>{option.actionLabel}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
