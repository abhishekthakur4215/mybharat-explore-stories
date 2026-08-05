'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { listAllFeatured } from '@/lib/api/featured';
import { FEATURED_ACTIVE_LIMIT_PER_TYPE, FEATURED_DEFAULT_CATEGORY } from '@/lib/api/featured-config';
import {
  moderationContentTypeToFeatured,
  parseFeaturedContentId,
} from '@/lib/api/featured-hydrate';
import { buildFeaturedPositionOptions, availableFeaturedPositionOptions, isFeaturedPositionAvailable } from '@/lib/moderation/featured-positions';
import {
  EMPTY_PUBLISHING_SETTINGS,
  type PublishingSettings,
} from '@/lib/moderation/publishing-settings';
import type { ModerationSubmissionRow } from '@/types/moderation';

import { ModerationChevronIcon } from './ModerationIcons';
import styles from './publishing-settings.module.css';

type PublishingSettingsPopupProps = {
  open: boolean;
  row: ModerationSubmissionRow | null;
  initialSettings?: PublishingSettings;
  onClose: () => void;
  onSave: (
    row: ModerationSubmissionRow,
    settings: PublishingSettings,
  ) => void | Promise<void>;
};

function InfoIcon() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M7 6.2V10M7 4.2h.01"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function InfoBannerIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="#0D9488" />
      <path
        d="M10 9.2V14M10 6.2h.01"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function featuredLimitLabel(typeLabel: string): string {
  const trimmed = typeLabel.trim();
  if (!trimmed) return 'items';
  if (/ies$/i.test(trimmed) || /s$/i.test(trimmed)) return trimmed;
  if (/y$/i.test(trimmed)) return trimmed.replace(/y$/i, 'ies');
  return `${trimmed}s`;
}

function StepperIcon() {
  return (
    <svg viewBox="0 0 19 19" width="19" height="19" fill="none" aria-hidden="true">
      <path
        d="M6 7.5 9.5 4 13 7.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 11.5 9.5 15 13 11.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PublishingSettingsPopup({
  open,
  row,
  initialSettings,
  onClose,
  onSave,
}: PublishingSettingsPopupProps) {
  const titleId = useId();
  const [draft, setDraft] = useState<PublishingSettings>(
    initialSettings ?? EMPTY_PUBLISHING_SETTINGS,
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [occupiedPositions, setOccupiedPositions] = useState<number[]>([]);
  const [positionsLoading, setPositionsLoading] = useState(false);

  /** Existing saved slot only — not the dropdown draft selection. */
  const existingPosition = Number(initialSettings?.featuredPosition);
  const lockedCurrentPosition =
    initialSettings?.featuredStory &&
    Number.isFinite(existingPosition) &&
    existingPosition > 0
      ? existingPosition
      : undefined;

  const positionOptions = useMemo(
    () =>
      buildFeaturedPositionOptions(occupiedPositions, lockedCurrentPosition),
    [occupiedPositions, lockedCurrentPosition],
  );
  const selectablePositionOptions = useMemo(
    () => availableFeaturedPositionOptions(positionOptions),
    [positionOptions],
  );

  useEffect(() => {
    if (!open) return;
    setDraft(initialSettings ?? EMPTY_PUBLISHING_SETTINGS);
    setSaving(false);
    setErrorMessage('');
    setOccupiedPositions([]);
  }, [open, initialSettings]);

  useEffect(() => {
    if (!open || !row || !draft.featuredStory) {
      setOccupiedPositions([]);
      return;
    }

    const contentType = moderationContentTypeToFeatured(row.contentType);
    if (!contentType) return;

    const contentId = parseFeaturedContentId(row.sourceId);
    let cancelled = false;
    setPositionsLoading(true);

    void listAllFeatured(
      {
        category: FEATURED_DEFAULT_CATEGORY,
        featured: true,
        include_expired: false,
      },
      undefined,
      undefined,
      { revalidate: false },
    )
      .then((placements) => {
        if (cancelled) return;
        setOccupiedPositions(
          placements
            .filter(
              (item) =>
                !(
                  contentId != null &&
                  item.content_id === contentId &&
                  item.content_type === contentType
                ),
            )
            .map((item) => item.position)
            .filter(
              (value) => value >= 1 && value <= FEATURED_ACTIVE_LIMIT_PER_TYPE,
            ),
        );
      })
      .catch(() => {
        if (!cancelled) setOccupiedPositions([]);
      })
      .finally(() => {
        if (!cancelled) setPositionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, row, draft.featuredStory]);

  useEffect(() => {
    if (!draft.featuredStory || !draft.featuredPosition) return;
    const selected = Number(draft.featuredPosition);
    if (
      !isFeaturedPositionAvailable(
        selected,
        occupiedPositions,
        lockedCurrentPosition,
      )
    ) {
      setDraft((prev) => ({ ...prev, featuredPosition: '' }));
    }
  }, [
    occupiedPositions,
    draft.featuredStory,
    draft.featuredPosition,
    lockedCurrentPosition,
  ]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, saving]);

  if (!open || !row) return null;

  const activeRow = row;

  const primaryLabel = saving
    ? 'Saving…'
    : draft.publishStory || draft.featuredStory
      ? 'Save & Publish'
      : 'Save as Draft';

  async function handleSave() {
    if (saving) return;
    if (
      draft.featuredStory &&
      !draft.featuredPosition &&
      selectablePositionOptions.length > 0
    ) {
      setErrorMessage('Select an available featured position.');
      return;
    }
    if (draft.featuredStory && selectablePositionOptions.length === 0) {
      setErrorMessage(
        `All ${FEATURED_ACTIVE_LIMIT_PER_TYPE} featured slots are full. Remove an item from Featured content first.`,
      );
      return;
    }
    const selectedPosition = Number(draft.featuredPosition);
    if (
      draft.featuredStory &&
      draft.featuredPosition &&
      !isFeaturedPositionAvailable(
        selectedPosition,
        occupiedPositions,
        lockedCurrentPosition,
      )
    ) {
      setErrorMessage('That featured position is not available.');
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      await onSave(activeRow, draft);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to save publishing settings.',
      );
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className={styles.overlay}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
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
            Publishing Settings
          </h2>
          <p className={styles.subtitle}>
            Configure how this approved content will appear on the MY Bharat
            Success Stories page.
          </p>
        </header>

        <div className={styles.body}>
          <div className={styles.settingBlock}>
            <div className={styles.settingRow}>
              <span className={styles.settingLabel}>Publish Story</span>
              <button
                type="button"
                className={`${styles.toggle} ${draft.publishStory ? styles.toggleOn : ''}`}
                aria-pressed={draft.publishStory}
                aria-label="Publish Story"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    publishStory: !prev.publishStory,
                  }))
                }
              >
                <span className={styles.toggleKnob} />
              </button>
            </div>
            <p className={styles.caption}>
              <InfoIcon />
              Publish this story on the website
            </p>
          </div>

          <div className={styles.divider} />

          <div className={styles.settingBlock}>
            <div className={styles.settingRow}>
              <span className={styles.settingLabel}>Featured Story</span>
              <button
                type="button"
                className={`${styles.toggle} ${draft.featuredStory ? styles.toggleOn : ''}`}
                aria-pressed={draft.featuredStory}
                aria-label="Featured Story"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    featuredStory: !prev.featuredStory,
                  }))
                }
              >
                <span className={styles.toggleKnob} />
              </button>
            </div>
            <div
              className={styles.infoBanner}
              role="status"
            >
              <span className={styles.infoBannerIcon}>
                <InfoBannerIcon />
              </span>
              <p className={styles.infoBannerText}>
                <strong className={styles.infoBannerLabel}>Info</strong>
                {` You can only add a maximum of ${FEATURED_ACTIVE_LIMIT_PER_TYPE} ${featuredLimitLabel(activeRow.typeLabel)} in the featured section`}
              </p>
            </div>
          </div>

          {draft.featuredStory ? (
            <div className={styles.featuredFields}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Featured Position</span>
                <span className={styles.selectWrap}>
                  <select
                    className={`${styles.select} ${!draft.featuredPosition ? styles.selectPlaceholder : ''}`}
                    value={draft.featuredPosition}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        featuredPosition: event.target.value,
                      }))
                    }
                    aria-label="Featured Position"
                    disabled={positionsLoading}
                  >
                    <option value="">
                      {positionsLoading
                        ? 'Loading available positions…'
                        : selectablePositionOptions.length === 0
                          ? 'No featured slots available'
                          : 'Select the display position within the featured section'}
                    </option>
                    {positionOptions.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                        disabled={option.disabled}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ModerationChevronIcon className={styles.selectIcon} />
                </span>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Visible for</span>
                <span className={styles.daysWrap}>
                  <input
                    className={styles.daysInput}
                    type="number"
                    min={1}
                    max={365}
                    value={draft.visibleDays}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        visibleDays: Math.max(
                          1,
                          Number(event.target.value) || 1,
                        ),
                      }))
                    }
                    aria-label="Visible for days"
                  />
                  <span className={styles.daysSuffix}>days</span>
                  <span className={styles.stepper} aria-hidden="true">
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      aria-label="Increase days"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          visibleDays: Math.min(365, prev.visibleDays + 1),
                        }))
                      }
                    />
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      aria-label="Decrease days"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          visibleDays: Math.max(1, prev.visibleDays - 1),
                        }))
                      }
                    />
                    <StepperIcon />
                  </span>
                </span>
              </label>
            </div>
          ) : null}

          {errorMessage ? (
            <p className={styles.caption} role="alert">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.cancelBtn}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.primaryBtn}`}
            onClick={() => {
              void handleSave();
            }}
            disabled={saving}
          >
            {primaryLabel}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
