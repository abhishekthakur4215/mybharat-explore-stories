import { useState } from 'react';
import { Toast } from '@/components/ui/Toast/Toast';
import {
  WRITTEN_AUTHOR_TYPE_OPTIONS,
  resolveWrittenAuthorTypeValue,
} from '@/data/written-story-form';

import { ValidatedDateInput } from '../ValidatedDateInput';
import styles from '../written-story.module.css';

import type { UseWrittenStoryFormResult } from './useWrittenStoryForm';

type WrittenStoryStepAuthorProps = {
  form: UseWrittenStoryFormResult;
};

export function WrittenStoryStepAuthor({ form }: WrittenStoryStepAuthorProps) {
  const {
    ids,
    errors,
    isBlog,
    authorName,
    authorType,
    state,
    district,
    stateLocked,
    districtLocked,
    onStateChange,
    onDistrictChange,
    publishDate,
    statesLoading,
    districtsLoading,
    stateOptions,
    districtOptions,
    submitting,
    isSavingDraft,
    isSubmitting,
    submitError,
    successToast,
    isDraftDisabled,
    setSubmitError,
    setSuccessToast,
    goBack,
    onSaveDraft,
    onPublish,
  } = form;

  const [disabledDraftToast, setDisabledDraftToast] = useState(false);

  const handleSaveDraftClick = (event: React.MouseEvent) => {
    if (isDraftDisabled) {
      event.preventDefault();
      event.stopPropagation();
      setDisabledDraftToast(true);
      return;
    }
    onSaveDraft(event);
  };

  // Select value = stable slug (`youth`), never numeric id.
  const authorTypeValue = resolveWrittenAuthorTypeValue(authorType);
  const locationEditable = !stateLocked || !districtLocked;

  return (
    <section
      className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
      aria-labelledby="step-3-title"
    >
      <div className={styles.sectionHead}>
        <span className={styles.stepBadge} aria-hidden="true">
          3
        </span>
        <div>
          <h2
            id="step-3-title"
            className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
          >
            Author & Publishing Details
          </h2>
          <p
            className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
          >
            {locationEditable
              ? 'Author name is from your profile. State and district can be selected when not available on your profile.'
              : 'These details are auto-filled from your profile and cannot be edited.'}
          </p>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <label
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            htmlFor={ids.author}
          >
            Author Name
            <span className={styles.required}>*</span>
          </label>
          <div
            className={`ux4g-input ${styles.readOnlyControl} ${
              errors.authorName ? styles.inputInvalid : ''
            }`}
          >
            <input
              id={ids.author}
              className={`ux4g-input-input ${styles.readOnlyField}`}
              value={authorName}
              readOnly
              tabIndex={-1}
              placeholder="Author name autofill"
              maxLength={120}
              autoComplete="off"
              required
              aria-readonly="true"
              aria-invalid={Boolean(errors.authorName) || undefined}
              aria-describedby={
                errors.authorName ? `${ids.author}-error` : undefined
              }
              onFocus={(event) => event.currentTarget.blur()}
            />
          </div>
          {errors.authorName ? (
            <p
              id={`${ids.author}-error`}
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
              {errors.authorName}
            </p>
          ) : null}
        </div>

        {!isBlog ? (
          <div className={styles.field}>
            <label
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              htmlFor={ids.authorType}
            >
              Author Type
              <span className={styles.required}>*</span>
            </label>
            <div
              className={`ux4g-input ${styles.readOnlyControl} ${
                errors.authorType ? styles.selectInvalid : ''
              }`}
            >
              <select
                id={ids.authorType}
                className={`ux4g-input-input ${styles.selectNative}`}
                value={authorTypeValue}
                disabled
                required
                aria-invalid={Boolean(errors.authorType) || undefined}
                aria-describedby={
                  errors.authorType ? `${ids.authorType}-error` : undefined
                }
              >
                {WRITTEN_AUTHOR_TYPE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.authorType ? (
              <p
                id={`${ids.authorType}-error`}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.authorType}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              htmlFor={ids.state}
            >
              State
              {!isBlog ? <span className={styles.required}>*</span> : null}
            </label>
            <div
              className={`ux4g-input ${
                stateLocked ? styles.readOnlyControl : ''
              } ${errors.state ? styles.selectInvalid : ''}`}
            >
              <select
                id={ids.state}
                className={`ux4g-input-input ${styles.selectNative}`}
                value={state}
                disabled={stateLocked || statesLoading}
                required={!isBlog}
                aria-invalid={Boolean(errors.state) || undefined}
                aria-describedby={
                  errors.state ? `${ids.state}-error` : undefined
                }
                onChange={(event) => onStateChange(event.target.value)}
              >
                <option value="">
                  {statesLoading ? 'Loading states...' : 'Select State'}
                </option>
                {stateOptions.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.state ? (
              <p
                id={`${ids.state}-error`}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.state}
              </p>
            ) : null}
          </div>
          <div className={styles.field}>
            <label
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              htmlFor={ids.district}
            >
              District
              {!isBlog ? <span className={styles.required}>*</span> : null}
            </label>
            <div
              className={`ux4g-input ${
                districtLocked ? styles.readOnlyControl : ''
              } ${errors.district ? styles.selectInvalid : ''}`}
            >
              <select
                id={ids.district}
                className={`ux4g-input-input ${styles.selectNative}`}
                value={district}
                disabled={
                  districtLocked || !state || districtsLoading
                }
                required={!isBlog}
                aria-invalid={Boolean(errors.district) || undefined}
                aria-describedby={
                  errors.district ? `${ids.district}-error` : undefined
                }
                onChange={(event) => onDistrictChange(event.target.value)}
              >
                <option value="">
                  {!state
                    ? 'Select District'
                    : districtsLoading
                      ? 'Loading districts...'
                      : 'Select District'}
                </option>
                {districtOptions.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.district ? (
              <p
                id={`${ids.district}-error`}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.district}
              </p>
            ) : null}
          </div>
        </div>

        <div className={styles.field}>
          <label
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            htmlFor={ids.publishDate}
          >
            Post Date
            <span className={styles.required}>*</span>
          </label>
          <ValidatedDateInput
            id={ids.publishDate}
            value={publishDate}
            onChange={() => {
              // Post date is fixed to today for Article and Blog.
            }}
            required
            disabled
            invalid={Boolean(errors.publishDate)}
            describedBy={
              errors.publishDate ? `${ids.publishDate}-error` : undefined
            }
          />
          {errors.publishDate ? (
            <p
              id={`${ids.publishDate}-error`}
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
              {errors.publishDate}
            </p>
          ) : null}
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
          onClick={goBack}
          disabled={submitting}
        >
          ← Back
        </button>
        <div className={styles.actionsRight}>
          <span
            className={isDraftDisabled ? styles.btnDisabledDraftWrapper : undefined}
            onClick={isDraftDisabled ? handleSaveDraftClick : undefined}
          >
            <button
              type="button"
              className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnSecondary} ${
                isDraftDisabled ? styles.btnDisabledDraft : ''
              }`}
              onClick={handleSaveDraftClick}
              disabled={submitting}
              aria-disabled={isDraftDisabled || undefined}
            >
              {isSavingDraft ? 'Saving…' : 'Save as Draft'}
            </button>
          </span>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
            onClick={onPublish}
            disabled={submitting}
          >
            {isSubmitting ? 'Submitting…' : 'Submit'}
          </button>
        </div>
      </div>
      {submitError ? (
        <Toast
          type="error"
          message={submitError}
          duration={4000}
          onClose={() => setSubmitError(null)}
        />
      ) : null}
      {successToast && !submitError ? (
        <Toast
          type="success"
          message={successToast}
          duration={3000}
          onClose={() => setSuccessToast(null)}
        />
      ) : null}
      {disabledDraftToast ? (
        <Toast
          type="error"
          message="Save as draft is disabled because this story has already been submitted."
          duration={3500}
          onClose={() => setDisabledDraftToast(false)}
        />
      ) : null}
    </section>
  );
}
