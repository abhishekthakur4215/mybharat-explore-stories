'use client';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { Toast } from '@/components/ui/Toast/Toast';
import { useApp } from '@/contexts/context';
import {
  CREATOR_TYPES,
  REEL_MEDIA_CATEGORIES,
  type MediaUploadFile,
} from '@/data/reel-media-form';
import {
  appendQueryParam,
  buildMyStoriesManagementHref,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import { invalidateMyStoriesListCache } from '@/lib/admin/my-stories-list-cache';
import {
  getStoredMediaItem,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { todayIstIsoDate } from '@/lib/datetime/ist';
import {
  fetchMasterDistricts,
  fetchMasterStates,
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';

import { MediaFileUploadZone } from './MediaFileUploadZone';
import { ValidatedDateInput } from './ValidatedDateInput';
import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;

type MediaFormErrors = {
  title?: string;
  description?: string;
  categories?: string;
  files?: string;
};

type ToastState = { message: string; type: 'success' | 'error' };

const MEDIA_IMAGE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png';
const MEDIA_MAX_BYTES = 5 * 1024 * 1024;

function toggleCategory(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

export function UploadMediaForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useApp();
  const editId = searchParams.get('id')?.trim() ?? '';
  const isEditMode = Boolean(editId);
  const myStoriesHref = buildMyStoriesManagementHref(
    resolveMyStoriesTypeParam(searchParams.get('type')),
  );
  const ids = {
    title: useId(),
    description: useId(),
    images: useId(),
    creatorName: useId(),
    creatorType: useId(),
    state: useId(),
    district: useId(),
    publishDate: useId(),
  };

  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<MediaFormErrors>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState(editId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [files, setFiles] = useState<MediaUploadFile[]>([]);
  const [creatorName, setCreatorName] = useState('');
  const [creatorType, setCreatorType] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [publishDate, setPublishDate] = useState(() => todayIstIsoDate());

  const [masterStates, setMasterStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [masterDistricts, setMasterDistricts] = useState<MasterDistrict[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);

  useEffect(() => {
    if (!editId) return;
    const existing = getStoredMediaItem(editId);
    if (!existing) return;

    setSavedDraftId(existing.id);
    setTitle(existing.title);
    setDescription(existing.description);
    setCategories(existing.categories);
    setFiles(
      existing.files.map((file) => ({
        id: file.id,
        name: file.name,
        sizeLabel: file.sizeLabel,
      })),
    );
    setCreatorName(existing.creatorName);
    setCreatorType(existing.creatorType);
    setState(existing.state);
    setDistrict(existing.district);
    if (existing.publishDate) {
      setPublishDate(existing.publishDate);
    }
  }, [editId]);

  useEffect(() => {
    if (isEditMode) return;
    const profileName = user?.name?.trim();
    if (!profileName) return;
    setCreatorName((prev) => (prev.trim() ? prev : profileName));
  }, [isEditMode, user?.name]);

  const stateOptions = useMemo(
    () =>
      masterStates
        .map((item) => ({
          id: item.id,
          label: formatMasterName(item.name),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [masterStates],
  );

  const districtOptions = useMemo(
    () =>
      masterDistricts
        .map((item) => ({
          id: item.id,
          label: formatMasterName(item.name),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [masterDistricts],
  );

  const selectedStateId = useMemo(() => {
    const id = Number(state);
    return Number.isFinite(id) && id > 0 ? id : undefined;
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    setStatesLoading(true);

    fetchMasterStates()
      .then((data) => {
        if (!cancelled) setMasterStates(data);
      })
      .catch(() => {
        if (!cancelled) setMasterStates([]);
      })
      .finally(() => {
        if (!cancelled) setStatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedStateId) {
      setMasterDistricts([]);
      setDistrictsLoading(false);
      return;
    }

    let cancelled = false;
    setDistrictsLoading(true);

    fetchMasterDistricts(selectedStateId)
      .then((data) => {
        if (!cancelled) setMasterDistricts(data);
      })
      .catch(() => {
        if (!cancelled) setMasterDistricts([]);
      })
      .finally(() => {
        if (!cancelled) setDistrictsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedStateId]);

  function clearError(field: keyof MediaFormErrors) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateStep1(): MediaFormErrors {
    const next: MediaFormErrors = {};
    if (!title.trim()) next.title = 'Media title is required.';
    if (!description.trim()) next.description = 'Description is required.';
    if (categories.length === 0) {
      next.categories = 'Select at least one category or tag.';
    }
    return next;
  }

  function validateStep2(): MediaFormErrors {
    const next: MediaFormErrors = {};
    if (files.length === 0) {
      next.files = 'Upload at least one image.';
    }
    return next;
  }

  function goBack() {
    if (step === 1) return;
    setStep((prev) => (prev - 1) as Step);
  }

  function goNext() {
    if (step === 1) {
      const stepErrors = validateStep1();
      if (Object.keys(stepErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...stepErrors }));
        return;
      }
      setErrors({});
      setStep(2);
      return;
    }

    if (step === 2) {
      const stepErrors = validateStep2();
      if (Object.keys(stepErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...stepErrors }));
        return;
      }
      setErrors({});
      setStep(3);
    }
  }

  function persistMedia(status: 'Draft' | 'Pending') {
    const saved = saveStoredMediaItem({
      id: savedDraftId || undefined,
      title: title.trim() || 'Untitled Media',
      description: description.trim(),
      categories,
      files: files.map((file) => ({
        id: file.id,
        name: file.name,
        sizeLabel: file.sizeLabel,
      })),
      creatorName: creatorName.trim() || user?.name?.trim() || '',
      creatorType,
      state,
      district,
      publishDate: publishDate || todayIstIsoDate(),
      status,
      authorUserId: user?.userId != null ? String(user.userId) : '',
    });
    setSavedDraftId(saved.id);
    invalidateMyStoriesListCache('media');
    return saved;
  }

  function onPublish() {
    if (submitting) return;
    const step1Errors = validateStep1();
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      setStep(1);
      setToast({
        type: 'error',
        message: 'Please complete the required media details.',
      });
      return;
    }

    const step2Errors = validateStep2();
    if (Object.keys(step2Errors).length > 0) {
      setErrors(step2Errors);
      setStep(2);
      setToast({
        type: 'error',
        message: 'Please upload at least one image before publishing.',
      });
      return;
    }

    setSubmitting(true);
    try {
      persistMedia('Pending');
      writeCachedMyStoriesTypeParam('media');
      const target = appendQueryParam(
        buildMyStoriesManagementHref('media'),
        'msg',
        'Media submitted for review successfully.',
      );
      router.push(target);
    } catch {
      setSubmitting(false);
      setToast({
        type: 'error',
        message: 'Something went wrong. Please try again.',
      });
    }
  }

  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    if (submitting) return;
    if (!title.trim()) {
      setErrors((prev) => ({ ...prev, title: 'Media title is required.' }));
      setStep(1);
      setToast({
        type: 'error',
        message: 'Enter a media title to save as draft.',
      });
      return;
    }
    persistMedia('Draft');
    setToast({ type: 'success', message: 'Draft saved successfully.' });
  }

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <div className={`ux4g-container-fluid ${styles.inner}`}>
        <nav
          className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.breadcrumb}`}
          aria-label="Breadcrumb"
        >
          <ReturnNavLink href={myStoriesHref} className="ux4g-text-primary">
            My Stories
          </ReturnNavLink>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isEditMode ? 'Edit Media' : 'Upload Media'}
          </span>
        </nav>

        <header className={styles.header}>
          <h1
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            {isEditMode ? 'Edit Media' : 'Upload Media'}
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            Upload media &amp; videos highlighting youth moments, activities,
            and achievements.
          </p>
        </header>

        {step === 1 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="media-step-1"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              <div>
                <h2
                  id="media-step-1"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Media Details
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Basic information about the uploaded media.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.title}
                >
                  Media Title
                  <span className={styles.required}>*</span>
                </label>
                <input
                  id={ids.title}
                  className={`${styles.input} ${
                    errors.title ? styles.inputInvalid : ''
                  }`}
                  value={title}
                  onChange={createSanitizedChangeHandler(setTitle, {
                    getValue: () => title,
                    onClearError: () => clearError('title'),
                  })}
                  onPaste={createSanitizedPasteHandler(title, (value) => {
                    clearError('title');
                    setTitle(value);
                  })}
                  placeholder="Enter media title"
                  maxLength={200}
                  aria-invalid={Boolean(errors.title)}
                  required
                />
                {errors.title ? (
                  <p
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.title}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.description}
                >
                  Description
                  <span className={styles.required}>*</span>
                </label>
                <PlainShortDescriptionInput
                  id={ids.description}
                  showCounter={false}
                  value={description}
                  onChange={(value) => {
                    clearError('description');
                    setDescription(value);
                  }}
                  invalid={Boolean(errors.description)}
                  placeholder="Write a short description about this moment"
                  maxLength={2000}
                  required
                  ariaLabel="Description"
                />
                {errors.description ? (
                  <p
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.description}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                >
                  Category / Tags
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={`${styles.chipRow} ${
                    errors.categories ? styles.chipRowInvalid : ''
                  }`}
                  role="group"
                  aria-label="Category / Tags"
                >
                  {REEL_MEDIA_CATEGORIES.map((item) => {
                    const selected = categories.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ${styles.chip} ${
                          selected ? styles.chipFilled : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() => {
                          clearError('categories');
                          setCategories((prev) => toggleCategory(prev, item));
                        }}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                {errors.categories ? (
                  <p
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.categories}
                  </p>
                ) : null}
              </div>
            </div>

            <div className={styles.actions}>
              <ReturnNavLink
                href={myStoriesHref}
                className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
              >
                ← Back
              </ReturnNavLink>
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
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="media-step-2"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2
                  id="media-step-2"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Upload Media
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Add images and related information.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                >
                  Upload Images
                  <span className={styles.required}>*</span>
                </span>
                <MediaFileUploadZone
                  inputId={ids.images}
                  files={files}
                  onChange={(nextFiles) => {
                    clearError('files');
                    setFiles(nextFiles);
                  }}
                  accept={MEDIA_IMAGE_ACCEPT}
                  maxSizeBytes={MEDIA_MAX_BYTES}
                  multiple
                  invalid={Boolean(errors.files)}
                  externalError={errors.files ?? null}
                  dropTitle="Drop file here"
                  hint="File type: JPG PNG Max size: 5 MB"
                  listLabel="Uploaded images"
                />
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
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="media-step-3"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                3
              </span>
              <div>
                <h2
                  id="media-step-3"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Creator &amp; Publishing Details
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Manage contributor details and story visibility.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.creatorName}
                >
                  Creator Name
                </label>
                <PlainShortDescriptionInput
                  id={ids.creatorName}
                  singleLine
                  showCounter={false}
                  value={creatorName}
                  onChange={setCreatorName}
                  placeholder="Enter creator name"
                  maxLength={120}
                  ariaLabel="Creator Name"
                />
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.creatorType}
                >
                  Creator Type
                </label>
                <select
                  id={ids.creatorType}
                  className={styles.select}
                  value={creatorType}
                  onChange={(event) => setCreatorType(event.target.value)}
                >
                  <option value="">Select creator type</option>
                  {CREATOR_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label
                    className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                    htmlFor={ids.state}
                  >
                    State
                  </label>
                  <select
                    id={ids.state}
                    className={styles.select}
                    value={state}
                    onChange={(event) => {
                      setState(event.target.value);
                      setDistrict('');
                    }}
                    disabled={statesLoading}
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
                <div className={styles.field}>
                  <label
                    className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                    htmlFor={ids.district}
                  >
                    District
                  </label>
                  <select
                    id={ids.district}
                    className={styles.select}
                    value={district}
                    onChange={(event) => setDistrict(event.target.value)}
                    disabled={!state || districtsLoading}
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
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.publishDate}
                >
                  Publish Date
                </label>
                <ValidatedDateInput
                  id={ids.publishDate}
                  value={publishDate}
                  onChange={setPublishDate}
                  futureOnly={false}
                  calendarLabel="Choose publish date"
                />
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
                  className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
                  onClick={onSaveDraft}
                  disabled={submitting}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
                  onClick={onPublish}
                  disabled={submitting}
                >
                  {submitting ? 'Publishing...' : 'Publish'}
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </div>
      {toast ? (
        <Toast
          type={toast.type}
          message={toast.message}
          duration={3000}
          onClose={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
