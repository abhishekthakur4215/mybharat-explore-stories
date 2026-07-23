'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useId,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';

import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  JOURNEY_FILTER_DISTRICTS,
  JOURNEY_FILTER_STATES,
} from '@/data/journey-filters';
import {
  WRITTEN_AUTHOR_TYPES,
  WRITTEN_STORY_CATEGORIES,
  WRITTEN_STORY_TYPES,
} from '@/data/written-story-form';
import type { MediaUploadFile } from '@/data/reel-media-form';
import {
  firstErrorField,
  validateWrittenStoryStep,
  type WrittenStoryErrors,
  type WrittenStoryField,
} from '@/lib/validation/written-story';

import { StoryRichTextEditor } from './StoryRichTextEditor';
import { MediaFileUploadZone } from './MediaFileUploadZone';
import { ValidatedDateInput } from './ValidatedDateInput';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;

const STEP_FIELD_ORDER: Record<Step, WrittenStoryField[]> = {
  1: [
    'storyType',
    'title',
    'shortDescription',
    'category',
    'tags',
    'cover',
  ],
  2: ['body'],
  3: ['authorName', 'authorType', 'state', 'district', 'publishDate'],
};

const ALL_FIELD_ORDER: WrittenStoryField[] = [
  ...STEP_FIELD_ORDER[1],
  ...STEP_FIELD_ORDER[2],
  ...STEP_FIELD_ORDER[3],
];

export function CreateWrittenStoryForm() {
  const router = useRouter();
  const formId = useId();
  const ids = {
    title: `${formId}-title`,
    shortDesc: `${formId}-short-desc`,
    cover: `${formId}-cover`,
    body: `${formId}-body`,
    bodyError: `${formId}-body-error`,
    author: `${formId}-author`,
    authorType: `${formId}-author-type`,
    state: `${formId}-state`,
    district: `${formId}-district`,
    publishDate: `${formId}-publish-date`,
    tagInput: `${formId}-tag-input`,
    tags: `${formId}-tags`,
    category: `${formId}-category`,
  };

  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<WrittenStoryErrors>({});

  // Step 1
  const [storyType, setStoryType] = useState<string>('Article');
  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [coverFiles, setCoverFiles] = useState<MediaUploadFile[]>([]);

  // Step 2
  const [body, setBody] = useState('');

  // Step 3
  const [authorName, setAuthorName] = useState('');
  const [authorType, setAuthorType] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [publishDate, setPublishDate] = useState('');

  const districts = state ? (JOURNEY_FILTER_DISTRICTS[state] ?? []) : [];

  function getValues() {
    return {
      storyType,
      title,
      shortDescription,
      category,
      tagCount: tags.length,
      coverCount: coverFiles.length,
      bodyHtml: body,
      authorName,
      authorType,
      state,
      district,
      publishDate,
    };
  }

  function clearFieldError(field: WrittenStoryField) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusField(field: WrittenStoryField) {
    const map: Partial<Record<WrittenStoryField, string>> = {
      title: ids.title,
      shortDescription: ids.shortDesc,
      category: ids.category,
      tags: ids.tags,
      cover: ids.cover,
      body: ids.body,
      authorName: ids.author,
      authorType: ids.authorType,
      state: ids.state,
      district: ids.district,
      publishDate: ids.publishDate,
    };

    const elementId = map[field];
    const el = elementId ? document.getElementById(elementId) : null;
    if (el instanceof HTMLElement) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function applyErrors(
    nextErrors: WrittenStoryErrors,
    focusOrder: WrittenStoryField[],
    targetStep?: Step,
  ): boolean {
    setErrors(nextErrors);
    const hasErrors = Object.keys(nextErrors).length > 0;
    if (!hasErrors) return true;

    if (targetStep && targetStep !== step) {
      setStep(targetStep);
      // Focus after step paints
      window.requestAnimationFrame(() => {
        const field = firstErrorField(nextErrors, focusOrder);
        if (field) focusField(field);
      });
    } else {
      const field = firstErrorField(nextErrors, focusOrder);
      if (field) focusField(field);
    }
    return false;
  }

  function stepForField(field: WrittenStoryField): Step {
    if (STEP_FIELD_ORDER[1].includes(field)) return 1;
    if (STEP_FIELD_ORDER[2].includes(field)) return 2;
    return 3;
  }

  function addTag(value: string) {
    const next = value.trim();
    if (!next || tags.includes(next)) return;
    setTags((prev) => [...prev, next]);
    setTagDraft('');
    clearFieldError('tags');
  }

  function onTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(tagDraft);
    } else if (event.key === 'Backspace' && !tagDraft && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  }

  function goBack() {
    if (step === 1) return;
    setErrors({});
    setStep((prev) => (prev - 1) as Step);
  }

  function goNext() {
    const nextErrors = validateWrittenStoryStep(step, getValues(), 'next');
    if (!applyErrors(nextErrors, STEP_FIELD_ORDER[step])) return;
    setErrors({});
    if (step < 3) setStep((prev) => (prev + 1) as Step);
  }

  function onPublish() {
    const values = getValues();
    const nextErrors = {
      ...validateWrittenStoryStep(1, values, 'publish'),
      ...validateWrittenStoryStep(2, values, 'publish'),
      ...validateWrittenStoryStep(3, values, 'publish'),
    };

    if (Object.keys(nextErrors).length > 0) {
      const field = firstErrorField(nextErrors, ALL_FIELD_ORDER);
      const target = field ? stepForField(field) : 3;
      applyErrors(nextErrors, ALL_FIELD_ORDER, target);
      return;
    }

    setErrors({});
    router.push(ADMIN_CREATE_ROUTES.management);
  }

  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    const nextErrors = validateWrittenStoryStep(1, getValues(), 'draft');
    if (Object.keys(nextErrors).length > 0) {
      applyErrors(nextErrors, ['title'], 1);
      return;
    }
    setErrors({});
    /* UI only — API wiring later */
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href={ADMIN_CREATE_ROUTES.management}>
            Success Stories Management
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>Create Written Story</span>
        </nav>

        <header className={styles.header}>
          <h1 className={styles.title}>Create Written Story</h1>
          <p className={styles.subtitle}>
            Share inspiring journeys, achievements, and impact stories through
            articles.
          </p>
        </header>

        {step === 1 ? (
          <section className={styles.card} aria-labelledby="step-1-title">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              <div>
                <h2 id="step-1-title" className={styles.sectionTitle}>
                  Story Details
                </h2>
                <p className={styles.sectionHint}>
                  Basic information required to create the story.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <span className={styles.label}>
                  Select Story Type
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={styles.radioGroup}
                  role="radiogroup"
                  aria-label="Story type"
                  aria-invalid={Boolean(errors.storyType) || undefined}
                >
                  {WRITTEN_STORY_TYPES.filter((type) => type !== 'Blog').map(
                    (type) => (
                      <label key={type} className={styles.radioLabel}>
                        <input
                          type="radio"
                          name="story-type"
                          value={type}
                          checked={storyType === type}
                          onChange={() => {
                            setStoryType(type);
                            clearFieldError('storyType');
                          }}
                        />
                        {type}
                      </label>
                    ),
                  )}
                </div>
                {errors.storyType ? (
                  <p className={styles.fieldError} role="alert">
                    {errors.storyType}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.title}>
                  Story Title
                  <span className={styles.required}>*</span>
                </label>
                <input
                  id={ids.title}
                  className={`${styles.input} ${
                    errors.title ? styles.inputInvalid : ''
                  }`}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearFieldError('title');
                  }}
                  placeholder="Enter success story title"
                  maxLength={200}
                  required
                  aria-invalid={Boolean(errors.title) || undefined}
                  aria-describedby={
                    errors.title ? `${ids.title}-error` : undefined
                  }
                />
                {errors.title ? (
                  <p
                    id={`${ids.title}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.title}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.shortDesc}>
                  Short Description
                  <span className={styles.required}>*</span>
                </label>
                <textarea
                  id={ids.shortDesc}
                  className={`${styles.textarea} ${
                    errors.shortDescription ? styles.textareaInvalid : ''
                  }`}
                  value={shortDescription}
                  onChange={(event) => {
                    setShortDescription(event.target.value);
                    clearFieldError('shortDescription');
                  }}
                  placeholder="Write a short summary about this story"
                  maxLength={2000}
                  required
                  aria-invalid={Boolean(errors.shortDescription) || undefined}
                  aria-describedby={
                    errors.shortDescription
                      ? `${ids.shortDesc}-error`
                      : undefined
                  }
                />
                {errors.shortDescription ? (
                  <p
                    id={`${ids.shortDesc}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.shortDescription}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <span className={styles.label} id={`${ids.category}-label`}>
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
                  {WRITTEN_STORY_CATEGORIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`${styles.chip} ${
                        category === item ? styles.chipActive : ''
                      }`}
                      aria-pressed={category === item}
                      onClick={() => {
                        setCategory(item);
                        clearFieldError('category');
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {errors.category ? (
                  <p
                    id={`${ids.category}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.category}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.tagInput}>
                  Tags
                  <span className={styles.required}>*</span>
                </label>
                <div
                  id={ids.tags}
                  className={`${styles.tagBox} ${
                    errors.tags ? styles.inputInvalid : ''
                  }`}
                  tabIndex={-1}
                >
                  {tags.map((tag) => (
                    <span key={tag} className={styles.tagPill}>
                      {tag}
                      <button
                        type="button"
                        className={styles.tagRemove}
                        aria-label={`Remove ${tag}`}
                        onClick={() => {
                          setTags((prev) =>
                            prev.filter((item) => item !== tag),
                          );
                          clearFieldError('tags');
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    id={ids.tagInput}
                    className={styles.tagInput}
                    value={tagDraft}
                    onChange={(event) => setTagDraft(event.target.value)}
                    onKeyDown={onTagKeyDown}
                    onBlur={() => addTag(tagDraft)}
                    placeholder="Type more..."
                    autoComplete="off"
                    aria-invalid={Boolean(errors.tags) || undefined}
                    aria-describedby={
                      errors.tags ? `${ids.tags}-error` : undefined
                    }
                  />
                </div>
                {errors.tags ? (
                  <p
                    id={`${ids.tags}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.tags}
                  </p>
                ) : (
                  <p className={styles.helpText}>
                    Add tags related to the story
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <span className={styles.label} id={`${ids.cover}-label`}>
                  Cover Image Upload
                  <span className={styles.required}>*</span>
                </span>
                <MediaFileUploadZone
                  inputId={ids.cover}
                  files={coverFiles}
                  onChange={(files) => {
                    setCoverFiles(files);
                    clearFieldError('cover');
                  }}
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  hint="File type: JPG PNG · Max size: 500 KB"
                  dropTitle="Drop file here"
                  listLabel="Uploaded cover files"
                  maxSizeBytes={500 * 1024}
                  maxSizeError="Cover image must be 500 KB or smaller."
                  acceptError="Cover image must be JPG or PNG only."
                  invalid={Boolean(errors.cover)}
                  externalError={errors.cover}
                />
              </div>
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
        ) : null}

        {step === 2 ? (
          <section className={styles.card} aria-labelledby="step-2-title">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2 id="step-2-title" className={styles.sectionTitle}>
                  Story Content
                </h2>
                <p className={styles.sectionHint}>
                  Share the complete journey, experience and impact created.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.body}>
                  Story Description (Rich Text Editor)
                  <span className={styles.required}>*</span>
                </label>
                <StoryRichTextEditor
                  id={ids.body}
                  value={body}
                  onChange={(html) => {
                    setBody(html);
                    clearFieldError('body');
                  }}
                  required
                  invalid={Boolean(errors.body)}
                  describedBy={errors.body ? ids.bodyError : undefined}
                />
                {errors.body ? (
                  <p id={ids.bodyError} className={styles.fieldError} role="alert">
                    {errors.body}
                  </p>
                ) : null}
              </div>
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
                onClick={goBack}
              >
                ← Back
              </button>
              <button
                type="button"
                className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
                onClick={goNext}
              >
                Next
              </button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section className={styles.card} aria-labelledby="step-3-title">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                3
              </span>
              <div>
                <h2 id="step-3-title" className={styles.sectionTitle}>
                  Author & Publishing Details
                </h2>
                <p className={styles.sectionHint}>
                  Manage contributor details and story visibility.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.author}>
                  Author Name
                  <span className={styles.required}>*</span>
                </label>
                <input
                  id={ids.author}
                  className={`${styles.input} ${
                    errors.authorName ? styles.inputInvalid : ''
                  }`}
                  value={authorName}
                  onChange={(event) => {
                    setAuthorName(event.target.value);
                    clearFieldError('authorName');
                  }}
                  placeholder="Author name autofill"
                  maxLength={120}
                  autoComplete="name"
                  required
                  aria-invalid={Boolean(errors.authorName) || undefined}
                  aria-describedby={
                    errors.authorName ? `${ids.author}-error` : undefined
                  }
                />
                {errors.authorName ? (
                  <p
                    id={`${ids.author}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.authorName}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.authorType}>
                  Author Type
                  <span className={styles.required}>*</span>
                </label>
                <select
                  id={ids.authorType}
                  className={`${styles.select} ${
                    errors.authorType ? styles.selectInvalid : ''
                  }`}
                  value={authorType}
                  onChange={(event) => {
                    setAuthorType(event.target.value);
                    clearFieldError('authorType');
                  }}
                  required
                  aria-invalid={Boolean(errors.authorType) || undefined}
                  aria-describedby={
                    errors.authorType ? `${ids.authorType}-error` : undefined
                  }
                >
                  <option value="">Select author type</option>
                  {WRITTEN_AUTHOR_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                {errors.authorType ? (
                  <p
                    id={`${ids.authorType}-error`}
                    className={styles.fieldError}
                    role="alert"
                  >
                    {errors.authorType}
                  </p>
                ) : null}
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={ids.state}>
                    State
                    <span className={styles.required}>*</span>
                  </label>
                  <select
                    id={ids.state}
                    className={`${styles.select} ${
                      errors.state ? styles.selectInvalid : ''
                    }`}
                    value={state}
                    onChange={(event) => {
                      setState(event.target.value);
                      setDistrict('');
                      clearFieldError('state');
                      clearFieldError('district');
                    }}
                    required
                    aria-invalid={Boolean(errors.state) || undefined}
                    aria-describedby={
                      errors.state ? `${ids.state}-error` : undefined
                    }
                  >
                    <option value="">Select State</option>
                    {JOURNEY_FILTER_STATES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {errors.state ? (
                    <p
                      id={`${ids.state}-error`}
                      className={styles.fieldError}
                      role="alert"
                    >
                      {errors.state}
                    </p>
                  ) : null}
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={ids.district}>
                    District
                    <span className={styles.required}>*</span>
                  </label>
                  <select
                    id={ids.district}
                    className={`${styles.select} ${
                      errors.district ? styles.selectInvalid : ''
                    }`}
                    value={district}
                    onChange={(event) => {
                      setDistrict(event.target.value);
                      clearFieldError('district');
                    }}
                    disabled={!state}
                    required
                    aria-invalid={Boolean(errors.district) || undefined}
                    aria-describedby={
                      errors.district ? `${ids.district}-error` : undefined
                    }
                  >
                    <option value="">Select District</option>
                    {districts.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {errors.district ? (
                    <p
                      id={`${ids.district}-error`}
                      className={styles.fieldError}
                      role="alert"
                    >
                      {errors.district}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.publishDate}>
                  Publish Date
                  <span className={styles.required}>*</span>
                </label>
                <ValidatedDateInput
                  id={ids.publishDate}
                  value={publishDate}
                  onChange={(value) => {
                    setPublishDate(value);
                    clearFieldError('publishDate');
                  }}
                  required
                  invalid={Boolean(errors.publishDate)}
                  describedBy={
                    errors.publishDate
                      ? `${ids.publishDate}-error`
                      : undefined
                  }
                />
                {errors.publishDate ? (
                  <p
                    id={`${ids.publishDate}-error`}
                    className={styles.fieldError}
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
              >
                ← Back
              </button>
              <div className={styles.actionsRight}>
                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnSecondary}`}
                  onClick={onSaveDraft}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
                  onClick={onPublish}
                >
                  Publish
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
