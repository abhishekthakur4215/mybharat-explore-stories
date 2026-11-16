'use client';

import { useLayoutEffect, useRef } from 'react';

import { COVER_IMAGE_ACCEPT } from '@/data/reel-media-form';
import type { PodcastGuest } from '@/data/podcast-form';

import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import styles from './written-story.module.css';

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M5.5 19.25c1.6-3 4-4.5 6.5-4.5s4.9 1.5 6.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChangeImageIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M2.5 11.5 11 3l2 2-8.5 8.5H2.5v-2Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RemoveImageIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="m4 4 8 8M12 4l-8 8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M4.5 6.5h11M8 6.5V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M15 6.5l-.7 9.1a1.5 1.5 0 0 1-1.5 1.4H7.2a1.5 1.5 0 0 1-1.5-1.4L5 6.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 9.5v5M11.5 9.5v5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GuestRemoveControl({
  guestId,
  label,
  onRemove,
}: {
  guestId: string;
  label: string;
  onRemove: (id: string) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const idRef = useRef(guestId);
  idRef.current = guestId;
  const onRemoveRef = useRef(onRemove);
  onRemoveRef.current = onRemove;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleClick = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const id = el.getAttribute('data-remove-guest') || idRef.current;
      onRemoveRef.current(id);
    };
    el.addEventListener('click', handleClick, true);
    return () => el.removeEventListener('click', handleClick, true);
  }, []);

  return (
    <span
      ref={ref}
      role="button"
      tabIndex={0}
      className={styles.guestRemoveBtn}
      data-remove-guest={guestId}
      aria-label={label}
      title="Remove this guest"
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onRemove(idRef.current);
        }
      }}
    >
      <TrashIcon />
      Remove
    </span>
  );
}

type PodcastGuestRowProps = {
  guest: PodcastGuest;
  rowNumber: number;
  canRemove: boolean;
  imageInputId: string;
  onPatch: (guestId: string, patch: Partial<PodcastGuest>) => void;
  onRemove: (guestId: string) => void;
  onPickImage: (guestId: string, file: File | undefined) => void;
};

export function PodcastGuestRow({
  guest,
  rowNumber,
  canRemove,
  imageInputId,
  onPatch,
  onRemove,
  onPickImage,
}: PodcastGuestRowProps) {
  const guestId = guest.id;

  return (
    <section className={styles.guestRow} data-guest-id={guestId}>
      <div className={styles.guestRowHead}>
        <p
          className={`ux4g-text ux4g-fs-14 ux4g-fw-semibold ux4g-lh-20 ${styles.guestRowTitle}`}
        >
          Guest {rowNumber}
          {guest.name.trim() ? ` — ${guest.name.trim()}` : ''}
        </p>
      </div>

      <div className={styles.guestRowBody}>
        <div className={styles.guestField}>
          <label
            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
            htmlFor={`${guestId}-name`}
          >
            Guest Name
          </label>
          <PlainShortDescriptionInput
            id={`${guestId}-name`}
            singleLine
            showCounter={false}
            value={guest.name}
            onChange={(value) => onPatch(guestId, { name: value })}
            placeholder="Enter guest name"
            maxLength={120}
            ariaLabel="Guest Name"
          />
        </div>

        <div className={styles.guestField}>
          <label
            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
            htmlFor={`${guestId}-location`}
          >
            Location
          </label>
          <PlainShortDescriptionInput
            id={`${guestId}-location`}
            singleLine
            showCounter={false}
            value={guest.location}
            onChange={(value) => onPatch(guestId, { location: value })}
            placeholder="Enter location"
            maxLength={120}
            ariaLabel="Location"
          />
        </div>

        <div className={styles.guestField}>
          <label
            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
            htmlFor={`${guestId}-designation`}
          >
            Designation
          </label>
          <PlainShortDescriptionInput
            id={`${guestId}-designation`}
            singleLine
            showCounter={false}
            value={guest.designation}
            onChange={(value) => onPatch(guestId, { designation: value })}
            placeholder="Enter designation"
            maxLength={120}
            ariaLabel="Designation"
          />
        </div>

        <div className={styles.guestField}>
          <span
            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
          >
            Profile Image
          </span>
          {guest.imagePreviewUrl ? (
            <div
              className={`${styles.profileUpload} ${styles.profileUploadHasImage}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob or CDN preview */}
              <img
                src={guest.imagePreviewUrl}
                alt={guest.imageName || 'Guest profile preview'}
                className={styles.profileThumb}
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
              <div className={styles.profilePreviewActions}>
                <label
                  className={styles.profileActionBtn}
                  htmlFor={imageInputId}
                  aria-label={`Change profile image${guest.name ? ` for ${guest.name}` : ''}`}
                >
                  <ChangeImageIcon />
                </label>
                <button
                  type="button"
                  className={`${styles.profileActionBtn} ${styles.profileRemoveBtn}`}
                  onClick={() => onPickImage(guestId, undefined)}
                  aria-label={`Remove profile image${guest.name ? ` for ${guest.name}` : ''}`}
                >
                  <RemoveImageIcon />
                </button>
              </div>
              <input
                id={imageInputId}
                className={styles.fileInput}
                type="file"
                accept={COVER_IMAGE_ACCEPT}
                onChange={(event) => {
                  onPickImage(guestId, event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </div>
          ) : (
            <label className={styles.profileUpload}>
              <PersonIcon />
              <input
                id={imageInputId}
                className={styles.fileInput}
                type="file"
                accept={COVER_IMAGE_ACCEPT}
                onChange={(event) => {
                  onPickImage(guestId, event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
          )}
        </div>
      </div>

      {canRemove ? (
        <div className={styles.guestRowFoot}>
          <GuestRemoveControl
            guestId={guestId}
            label={`Remove guest ${guest.name.trim() || rowNumber}`}
            onRemove={onRemove}
          />
        </div>
      ) : null}
    </section>
  );
}
