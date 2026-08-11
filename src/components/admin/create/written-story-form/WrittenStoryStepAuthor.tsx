'use client';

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
    publishDate,
    statesLoading,
    districtsLoading,
    stateOptions,
    districtOptions,
    submitting,
    submitError,
    draftSaved,
    goBack,
    onSaveDraft,
    onPublish,
  } = form;

  // Select value = stable slug (`youth`), never numeric id.
  const authorTypeValue = resolveWrittenAuthorTypeValue(authorType);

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
            These details are auto-filled from your profile and cannot be
            edited.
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
              className={`ux4g-input ${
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
                errors.state ? styles.selectInvalid : ''
              }`}
            >
              <select
                id={ids.state}
                className={`ux4g-input-input ${styles.selectNative}`}
                value={state}
                disabled
                required={!isBlog}
                aria-invalid={Boolean(errors.state) || undefined}
                aria-describedby={
                  errors.state ? `${ids.state}-error` : undefined
                }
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
                errors.district ? styles.selectInvalid : ''
              }`}
            >
              <select
                id={ids.district}
                className={`ux4g-input-input ${styles.selectNative}`}
                value={district}
                disabled
                required={!isBlog}
                aria-invalid={Boolean(errors.district) || undefined}
                aria-describedby={
                  errors.district ? `${ids.district}-error` : undefined
                }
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
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnSecondary}`}
            onClick={onSaveDraft}
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Save as Draft'}
          </button>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
            onClick={onPublish}
            disabled={submitting}
          >
            {submitting ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </div>
      {submitError ? (
        <p
          className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.fieldError}`}
          role="alert"
        >
          {submitError}
        </p>
      ) : null}
      {draftSaved && !submitError ? (
        <Toast
          message="Draft saved successfully."
          duration={3000}
          onClose={() => {}}
        />
      ) : null}
    </section>
  );
}
