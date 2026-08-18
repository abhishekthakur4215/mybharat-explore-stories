'use client';

import Link from 'next/link';

import { ChevronDownIcon } from '@/components/admin/management/AdminIcons';
import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  COVER_IMAGE_ACCEPT,
  COVER_IMAGE_TYPE_LABEL,
} from '@/data/reel-media-form';
import { WRITTEN_STORY_TYPES } from '@/data/written-story-form';
import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';

import { MediaFileUploadZone } from '../MediaFileUploadZone';
import { StoryRichTextEditor } from '../StoryRichTextEditor';
import styles from '../written-story.module.css';

import type { UseWrittenStoryFormResult } from './useWrittenStoryForm';

type WrittenStoryStepDetailsProps = {
  form: UseWrittenStoryFormResult;
};

export function WrittenStoryStepDetails({ form }: WrittenStoryStepDetailsProps) {
  const {
    ids,
    errors,
    isEditMode,
    isBlog,
    storyType,
    setStoryType,
    title,
    setTitle,
    shortDescription,
    setShortDescription,
    category,
    tags,
    tagsMenuOpen,
    tagsControlRef,
    coverFiles,
    coverUploading,
    handleCoverFilesChange,
    authorBio,
    setAuthorBio,
    storyCategories,
    categoryTagOptions,
    tagsTriggerLabel,
    clearFieldError,
    toggleTag,
    selectCategory,
    setTags,
    setTagsMenuOpen,
    goNext,
  } = form;

  return (
    <section
      className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
      aria-labelledby="step-1-title"
    >
      <div className={styles.sectionHead}>
        <span className={styles.stepBadge} aria-hidden="true">
          1
        </span>
        <div>
          <h2
            id="step-1-title"
            className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
          >
            Story Details
          </h2>
          <p
            className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
          >
            Basic information required to create the story.
          </p>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <span
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
          >
            Select Story Type
            <span className={styles.required}>*</span>
          </span>
          <div
            className={styles.radioGroup}
            role="radiogroup"
            aria-label="Story type"
            aria-invalid={Boolean(errors.storyType) || undefined}
          >
            {WRITTEN_STORY_TYPES.map((type) => {
              if (isEditMode && type !== storyType) return null;

              return (
                <label
                  key={type}
                  className={`ux4g-radio ux4g-radio-md ${styles.radioLabel}`}
                >
                  <input
                    type="radio"
                    name="story-type"
                    className="ux4g-radio-input"
                    value={type}
                    checked={storyType === type}
                    disabled={isEditMode}
                    onChange={() => setStoryType(type)}
                  />
                  <span className="ux4g-radio-control">
                    <span className="ux4g-radiomark" />
                  </span>
                  <span className="ux4g-radio-label ux4g-text ux4g-fs-14">
                    {type}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.storyType ? (
            <p
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
              {errors.storyType}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            htmlFor={ids.title}
          >
            Story Title
            <span className={styles.required}>*</span>
          </label>
          <div
            className={`ux4g-input ${styles.insideBoxInputWrapper} ${
              errors.title ? styles.inputInvalid : ''
            }`}
          >
            <input
              id={ids.title}
              className="ux4g-input-input"
              value={title}
              onChange={createSanitizedChangeHandler(setTitle, {
                getValue: () => title,
                onClearError: () => clearFieldError('title'),
              })}
              onPaste={createSanitizedPasteHandler(title, setTitle, {
                onClearError: () => clearFieldError('title'),
              })}
              placeholder="Enter success story title"
              maxLength={!isBlog ? 100 : 200}
              required
              aria-invalid={Boolean(errors.title) || undefined}
              aria-describedby={
                errors.title ? `${ids.title}-error` : undefined
              }
            />
            <span
              className={`${styles.insideBoxCounterInput} ${
                title.length >= (!isBlog ? 100 : 200)
                  ? styles.counterReached
                  : ''
              }`}
            >
              {title.length}/{!isBlog ? 100 : 200}
            </span>
          </div>
          {errors.title ? (
            <p
              id={`${ids.title}-error`}
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
              {errors.title}
            </p>
          ) : null}
        </div>

        {!isBlog ? (
          <div className={styles.field}>
            <label
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              htmlFor={ids.shortDesc}
            >
              Short Description
              <span className={styles.required}>*</span>
            </label>
            <div
              className={`ux4g-textarea ux4g-textarea-sm ${styles.textareaShell} ${
                errors.shortDescription ? 'ux4g-textarea-error' : ''
              }`}
            >
              <textarea
                id={ids.shortDesc}
                className="ux4g-textarea-input"
                value={shortDescription}
                onChange={createSanitizedChangeHandler(setShortDescription, {
                  getValue: () => shortDescription,
                  onClearError: () => clearFieldError('shortDescription'),
                })}
                onPaste={createSanitizedPasteHandler(
                  shortDescription,
                  setShortDescription,
                  {
                    onClearError: () => clearFieldError('shortDescription'),
                  },
                )}
                placeholder="Write a short summary about this story"
                maxLength={250}
                required
                aria-invalid={Boolean(errors.shortDescription) || undefined}
                aria-describedby={
                  errors.shortDescription
                    ? `${ids.shortDesc}-error`
                    : undefined
                }
              />
              <span
                className={`${styles.insideBoxCounterTextarea} ${
                  shortDescription.length >= 250
                    ? styles.counterReached
                    : ''
                }`}
              >
                {shortDescription.length}/250
              </span>
            </div>
            {errors.shortDescription ? (
              <p
                id={`${ids.shortDesc}-error`}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.shortDescription}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className={styles.field}>
          <span
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            id={`${ids.category}-label`}
          >
            Category
            <span className={styles.required}>*</span>
          </span>
          <div
            id={ids.category}
            className={`${styles.chipRow} ${
              errors.category ? styles.chipRowInvalid : ''
            }`}
            role="group"
            aria-labelledby={`${ids.category}-label`}
            aria-invalid={Boolean(errors.category) || undefined}
            tabIndex={-1}
          >
            {storyCategories.map((item) => (
              <button
                key={item}
                type="button"
                className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ${styles.chip} ${
                  category === item ? styles.chipActive : ''
                }`}
                aria-pressed={category === item}
                onClick={() => selectCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          {errors.category ? (
            <p
              id={`${ids.category}-error`}
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
              {errors.category}
            </p>
          ) : null}
        </div>

        {!isBlog ? (
          <div className={styles.field}>
            <span
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              id={`${ids.tags}-label`}
            >
              Tags
              <span className={styles.required}>*</span>
            </span>
            <div ref={tagsControlRef} className={styles.tagsControl}>
              <button
                type="button"
                id={ids.tags}
                className={`${styles.tagsTrigger} ${
                  errors.tags ? styles.tagsTriggerInvalid : ''
                }`}
                aria-labelledby={`${ids.tags}-label`}
                aria-haspopup="listbox"
                aria-expanded={tagsMenuOpen}
                aria-controls={ids.tagsMenu}
                aria-invalid={Boolean(errors.tags) || undefined}
                aria-describedby={
                  errors.tags ? `${ids.tags}-error` : undefined
                }
                disabled={!category}
                onClick={() => setTagsMenuOpen((open) => !open)}
              >
                <span className={styles.tagsTriggerLabel}>
                  {tagsTriggerLabel}
                </span>
                <ChevronDownIcon
                  className={`${styles.tagsChevron} ${
                    tagsMenuOpen ? styles.tagsChevronOpen : ''
                  }`}
                />
              </button>

              {tagsMenuOpen && category ? (
                <div
                  id={ids.tagsMenu}
                  className={styles.tagsMenu}
                  role="listbox"
                  aria-multiselectable="true"
                  aria-labelledby={`${ids.tags}-label`}
                >
                  {categoryTagOptions.map((option) => {
                    const selected = tags.includes(option);
                    return (
                      <div
                        key={option}
                        role="checkbox"
                        aria-checked={selected}
                        tabIndex={0}
                        className={`${styles.tagsOption} ${
                          selected ? styles.tagsOptionSelected : ''
                        }`}
                        onClick={() => toggleTag(option)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleTag(option);
                          }
                        }}
                      >
                        <span
                          className={`${styles.tagCheckboxBox} ${
                            selected ? styles.tagCheckboxBoxChecked : ''
                          }`}
                          aria-hidden="true"
                        >
                          {selected ? (
                            <svg
                              viewBox="0 0 12 10"
                              width="12"
                              height="10"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M1.5 5.2l3 3 6-6.4"
                                stroke="#fff"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : null}
                        </span>
                        <span className={styles.tagsOptionText}>
                          {option}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {tags.length > 0 ? (
              <div className={styles.tagBox} aria-live="polite">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className={`ux4g-tag-tonal-primary ${styles.tagPill}`}
                  >
                    {tag}
                    <button
                      type="button"
                      className={styles.tagRemove}
                      aria-label={`Remove ${tag}`}
                      onClick={() => {
                        setTags((prev) => prev.filter((item) => item !== tag));
                        clearFieldError('tags');
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            {errors.tags ? (
              <p
                id={`${ids.tags}-error`}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.tags}
              </p>
            ) : (
              <p
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.helpText}`}
              >
                {category
                  ? 'Select one or more tags related to the category'
                  : 'Choose a category to see available tags'}
              </p>
            )}
          </div>
        ) : null}

        <div className={styles.field}>
          <span
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            id={`${ids.cover}-label`}
          >
            Cover Image Upload
            <span className={styles.optionalHint}> (optional)</span>
          </span>
          <MediaFileUploadZone
            inputId={ids.cover}
            files={coverFiles}
            onChange={handleCoverFilesChange}
            accept={COVER_IMAGE_ACCEPT}
            hint={`File type: ${COVER_IMAGE_TYPE_LABEL} · Max size: 5 MB`}
            dropTitle="Drop file here"
            listLabel="Uploaded cover files"
            maxSizeBytes={5 * 1024 * 1024}
            maxSizeError="Cover image must be 5 MB or smaller."
            acceptError={`Cover image must be ${COVER_IMAGE_TYPE_LABEL} only.`}
            invalid={Boolean(errors.cover)}
            externalError={errors.cover}
            uploading={coverUploading}
            disabled={coverUploading}
          />
        </div>

        {isBlog ? (
          <div className={styles.field}>
            <label
              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
              htmlFor={ids.authorBio}
            >
              Author Bio
              <span className={styles.optionalHint}> (optional)</span>
            </label>
            <StoryRichTextEditor
              id={ids.authorBio}
              value={authorBio}
              onChange={(html) => {
                setAuthorBio(html);
                clearFieldError('authorBio');
              }}
              invalid={Boolean(errors.authorBio)}
              describedBy={errors.authorBio ? ids.authorBioError : undefined}
              placeholderVariant="plain"
              placeholder="Short author bio..."
              ariaLabel="Author bio"
            />
            {errors.authorBio ? (
              <p
                id={ids.authorBioError}
                className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                role="alert"
              >
                {errors.authorBio}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={styles.actions}>
        <Link
          href={ADMIN_CREATE_ROUTES.management}
          className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
        >
          ← Back
        </Link>
        <button
          type="button"
          className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
          onClick={goNext}
        >
          Next
        </button>
      </div>
    </section>
  );
}
