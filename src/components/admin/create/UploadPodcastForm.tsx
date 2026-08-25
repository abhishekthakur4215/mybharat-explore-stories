'use client';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';

import { Toast } from '@/components/ui/Toast/Toast';
import { useApp } from '@/contexts/context';
import { createEmptyGuest, type PodcastGuest } from '@/data/podcast-form';
import { listWrittenStoryCategories } from '@/data/written-story-form';
import {
  COVER_IMAGE_ACCEPT,
  COVER_IMAGE_TYPE_LABEL,
  formatFileSize,
  type MediaUploadFile,
} from '@/data/reel-media-form';
import {
  sanitizeUrlFieldValue,
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';
import {
  assertPodcastLinkReachable,
  firstUploadPodcastErrorField,
  validatePodcastGuestFields,
  validateUploadPodcastStep,
  type UploadPodcastErrors,
  type UploadPodcastField,
} from '@/lib/validation/upload-podcast';
import {
  fetchPodcastAdminItem,
  mapPodcastItemToUploadPrefill,
  savePodcastFromForm,
  uploadPodcastImageFile,
} from '@/lib/api/podcast-write';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import { invalidateMyStoriesListCache } from '@/lib/admin/my-stories-list-cache';
import {
  buildMyStoriesManagementHref,
  isMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';

import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import { MediaFileUploadZone } from './MediaFileUploadZone';
import { StoryRichTextEditor } from './StoryRichTextEditor';
import { ValidatedDateInput } from './ValidatedDateInput';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const TITLE_MAX = 100;
const SHORT_DESC_MAX = 250;

const STEP_FIELD_ORDER: Record<Step, UploadPodcastField[]> = {
  1: ['title', 'shortDescription', 'categories', 'thumbnail'],
  2: ['podcastLink'],
  3: ['about', 'publishDate'],
};

const ALL_FIELD_ORDER: UploadPodcastField[] = [
  ...STEP_FIELD_ORDER[1],
  ...STEP_FIELD_ORDER[2],
  ...STEP_FIELD_ORDER[3],
];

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

function updateGuest(
  guests: PodcastGuest[],
  id: string,
  patch: Partial<PodcastGuest>,
): PodcastGuest[] {
  return guests.map((guest) =>
    guest.id === id ? { ...guest, ...patch } : guest,
  );
}

function revokePreview(url?: string) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

function isAllowedCoverType(file: File): boolean {
  const type = file.type.toLowerCase();
  return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp';
}

export function UploadPodcastForm() {
  const router = useRouter();
  const { user } = useApp();
  const searchParams = useSearchParams();
  const urlType = searchParams.get('type');
  const editId = searchParams.get('id')?.trim() ?? '';
  const isEditMode = Boolean(editId);
  const myStoriesHref = buildMyStoriesManagementHref(
    isMyStoriesTypeParam(urlType) ? urlType : 'podcast',
  );
  const formId = useId();
  const ids = {
    title: `${formId}-title`,
    shortDesc: `${formId}-short-desc`,
    categories: `${formId}-categories`,
    thumb: `${formId}-thumb`,
    link: `${formId}-link`,
    about: `${formId}-about`,
    aboutError: `${formId}-about-error`,
    publishDate: `${formId}-publish-date`,
  };

  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<UploadPodcastErrors>({});
  const [storyCategories, setStoryCategories] = useState<string[]>([]);
  const [editPostId, setEditPostId] = useState(editId);
  const [existingStatus, setExistingStatus] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEditMode);
  const [loadError, setLoadError] = useState('');

  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [category, setCategory] = useState('');
  const [thumbFiles, setThumbFiles] = useState<MediaUploadFile[]>([]);
  const [existingThumbnailUrl, setExistingThumbnailUrl] = useState('');
  const [thumbUploading, setThumbUploading] = useState(false);

  const [podcastLink, setPodcastLink] = useState('');
  const [guests, setGuests] = useState<PodcastGuest[]>([
    createEmptyGuest('guest-1'),
  ]);
  const guestsRef = useRef(guests);
  guestsRef.current = guests;

  const [about, setAbout] = useState('');
  const [publishDate, setPublishDate] = useState('');
  const [guestImageError, setGuestImageError] = useState('');

  const [draftSaved, setDraftSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savingMode, setSavingMode] = useState<'draft' | 'submit' | null>(null);

  const isDraftDisabled = useMemo(() => {
    if (hasSubmitted) return true;
    const status = existingStatus.trim().toLowerCase();
    if (!status) return false;
    return status !== 'draft';
  }, [existingStatus, hasSubmitted]);

  useEffect(() => {
    void getWrittenStoryCategoryTagsMap().then((map) => {
      setStoryCategories(listWrittenStoryCategories(map));
    });
  }, []);

  useEffect(() => {
    return () => {
      guestsRef.current.forEach((guest) => revokePreview(guest.imagePreviewUrl));
    };
  }, []);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    setLoadingEdit(true);
    setLoadError('');
    void fetchPodcastAdminItem(editId)
      .then((item) => {
        if (cancelled) return;
        const prefill = item ? mapPodcastItemToUploadPrefill(item) : null;
        if (!prefill) {
          setLoadError('Could not load this podcast for editing.');
          return;
        }
        setEditPostId(prefill.postId);
        setExistingStatus(prefill.status);
        setTitle(prefill.title.slice(0, TITLE_MAX));
        setShortDescription(prefill.shortDescription.slice(0, SHORT_DESC_MAX));
        setCategory(prefill.category);
        setPodcastLink(prefill.podcastLink);
        setAbout(prefill.aboutHtml);
        setPublishDate(prefill.publishDate);
        setExistingThumbnailUrl(prefill.thumbnailUrl);
        if (prefill.thumbnailUrl) {
          setThumbFiles([
            {
              id: 'existing-thumb',
              name: 'Thumbnail',
              sizeLabel: '',
              previewUrl: prefill.thumbnailUrl,
            },
          ]);
        }
        if (prefill.guests.length > 0) {
          setGuests(
            prefill.guests.map((guest, index) => ({
              id: `guest-${index + 1}`,
              name: guest.name,
              location: guest.location,
              designation: guest.designation,
              imagePreviewUrl: guest.thumbUrl || undefined,
              thumbUrl: guest.thumbUrl || undefined,
            })),
          );
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Could not load this podcast for editing.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingEdit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId]);

  function getValues() {
    return {
      title,
      shortDescription,
      categoryCount: category ? 1 : 0,
      thumbnailCount: thumbFiles.length || (existingThumbnailUrl ? 1 : 0),
      podcastLink,
      aboutHtml: about,
      publishDate,
    };
  }

  function clearFieldError(field: UploadPodcastField) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusField(field: UploadPodcastField) {
    const map: Partial<Record<UploadPodcastField, string>> = {
      title: ids.title,
      shortDescription: ids.shortDesc,
      categories: ids.categories,
      thumbnail: ids.thumb,
      podcastLink: ids.link,
      about: ids.about,
      publishDate: ids.publishDate,
    };
    const elementId = map[field];
    const el = elementId ? document.getElementById(elementId) : null;
    if (el instanceof HTMLElement) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function stepForField(field: UploadPodcastField): Step {
    if (STEP_FIELD_ORDER[1].includes(field)) return 1;
    if (STEP_FIELD_ORDER[2].includes(field)) return 2;
    return 3;
  }

  function applyErrors(
    nextErrors: UploadPodcastErrors,
    focusOrder: UploadPodcastField[],
    targetStep?: Step,
  ): boolean {
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) return true;

    if (targetStep && targetStep !== step) {
      setStep(targetStep);
      window.requestAnimationFrame(() => {
        const field = firstUploadPodcastErrorField(nextErrors, focusOrder);
        if (field) focusField(field);
      });
    } else {
      const field = firstUploadPodcastErrorField(nextErrors, focusOrder);
      if (field) focusField(field);
    }
    return false;
  }

  function setGuestImage(guestId: string, file: File | undefined) {
    if (file) {
      if (!isAllowedCoverType(file)) {
        setGuestImageError(`Profile image must be ${COVER_IMAGE_TYPE_LABEL} only.`);
        return;
      }
      if (file.size > COVER_MAX_BYTES) {
        setGuestImageError(
          `Profile image must be ${formatFileSize(COVER_MAX_BYTES)} or smaller.`,
        );
        return;
      }
    }
    setGuestImageError('');
    setGuests((prev) =>
      prev.map((guest) => {
        if (guest.id !== guestId) return guest;
        revokePreview(guest.imagePreviewUrl);
        if (!file) {
          return {
            ...guest,
            imageName: undefined,
            imagePreviewUrl: undefined,
            imageFile: undefined,
            thumbUrl: undefined,
          };
        }
        return {
          ...guest,
          imageName: file.name,
          imagePreviewUrl: URL.createObjectURL(file),
          imageFile: file,
        };
      }),
    );

    if (!file) return;

    void uploadPodcastImageFile(file)
      .then((fileUrl) => {
        setGuests((prev) =>
          prev.map((guest) => {
            if (guest.id !== guestId) return guest;
            revokePreview(guest.imagePreviewUrl);
            return {
              ...guest,
              imageName: file.name,
              imagePreviewUrl: fileUrl,
              imageFile: undefined,
              thumbUrl: fileUrl,
            };
          }),
        );
      })
      .catch((error) => {
        setGuests((prev) =>
          prev.map((guest) => {
            if (guest.id !== guestId) return guest;
            revokePreview(guest.imagePreviewUrl);
            return {
              ...guest,
              imageName: undefined,
              imagePreviewUrl: undefined,
              imageFile: undefined,
              thumbUrl: undefined,
            };
          }),
        );
        setGuestImageError(
          error instanceof Error
            ? error.message
            : 'Guest image upload failed. Please try again.',
        );
      });
  }

  function handleThumbFilesChange(files: MediaUploadFile[]) {
    clearFieldError('thumbnail');

    if (!files.length) {
      setThumbFiles([]);
      setExistingThumbnailUrl('');
      return;
    }

    const picked = files[0];
    if (!picked?.file) {
      setThumbFiles(files);
      return;
    }

    setThumbFiles(files);
    setThumbUploading(true);

    void uploadPodcastImageFile(picked.file)
      .then((fileUrl) => {
        setExistingThumbnailUrl(fileUrl);
        setThumbFiles([
          {
            id: picked.id,
            name: picked.name,
            sizeLabel: picked.sizeLabel,
            previewUrl: fileUrl,
          },
        ]);
      })
      .catch((error) => {
        setThumbFiles([]);
        setExistingThumbnailUrl('');
        setErrors((prev) => ({
          ...prev,
          thumbnail:
            error instanceof Error
              ? error.message
              : 'Image upload failed. Please try again.',
        }));
      })
      .finally(() => {
        setThumbUploading(false);
      });
  }

  function removeGuest(guestId: string) {
    setGuests((prev) => {
      if (prev.length <= 1) {
        const [only] = prev;
        revokePreview(only.imagePreviewUrl);
        return [createEmptyGuest('guest-1')];
      }
      const target = prev.find((guest) => guest.id === guestId);
      revokePreview(target?.imagePreviewUrl);
      return prev.filter((guest) => guest.id !== guestId);
    });
  }

  function goBack() {
    if (step === 1) return;
    setErrors({});
    setStep((prev) => (prev - 1) as Step);
  }

  async function goNext() {
    const nextErrors = validateUploadPodcastStep(step, getValues(), 'next');
    if (step === 2) {
      const guestError = validatePodcastGuestFields(guests);
      if (guestError) {
        window.alert(guestError);
        return;
      }
      if (!nextErrors.podcastLink && podcastLink.trim()) {
        const linkError = await assertPodcastLinkReachable(podcastLink);
        if (linkError) nextErrors.podcastLink = linkError;
      }
    }
    if (!applyErrors(nextErrors, STEP_FIELD_ORDER[step])) return;
    setErrors({});
    if (step < 3) setStep((prev) => (prev + 1) as Step);
  }

  async function savePodcast(mode: 'draft' | 'submit') {
    const values = getValues();
    const nextErrors =
      mode === 'draft'
        ? validateUploadPodcastStep(1, values, 'draft')
        : {
            ...validateUploadPodcastStep(1, values, 'publish'),
            ...validateUploadPodcastStep(2, values, 'publish'),
            ...validateUploadPodcastStep(3, values, 'publish'),
          };

    if (mode === 'submit' && !nextErrors.podcastLink && podcastLink.trim()) {
      const linkError = await assertPodcastLinkReachable(podcastLink);
      if (linkError) nextErrors.podcastLink = linkError;
    }

    if (Object.keys(nextErrors).length > 0) {
      const field = firstUploadPodcastErrorField(nextErrors, ALL_FIELD_ORDER);
      const target = field ? stepForField(field) : 3;
      applyErrors(nextErrors, ALL_FIELD_ORDER, target);
      return;
    }

    const guestError = validatePodcastGuestFields(guests);
    if (guestError) {
      window.alert(guestError);
      return;
    }

    setErrors({});
    setSaveError('');
    setSaving(true);
    setSavingMode(mode);

    try {
      await savePodcastFromForm({
        mode,
        postId: editPostId || undefined,
        title,
        shortDescription,
        aboutHtml: about,
        podcastLink,
        publishDate,
        category,
        authorName: user?.name?.trim() || undefined,
        thumbnailFile: thumbFiles[0]?.file,
        thumbnailUrl: thumbFiles[0]?.file ? undefined : existingThumbnailUrl,
        guests: guests.map((guest) => ({
          name: guest.name,
          designation: guest.designation,
          location: guest.location,
          imageFile: guest.imageFile,
          thumbUrl: guest.imageFile ? undefined : guest.thumbUrl,
        })),
      });

      writeCachedMyStoriesTypeParam('podcast');
      invalidateMyStoriesListCache('podcast');
      const msg =
        mode === 'draft'
          ? 'Podcast saved as draft successfully.'
          : 'Podcast submitted for review successfully.';
      const sep = myStoriesHref.includes('?') ? '&' : '?';
      if (mode === 'submit') setHasSubmitted(true);
      if (mode === 'draft') setDraftSaved(true);
      router.replace(`${myStoriesHref}${sep}msg=${encodeURIComponent(msg)}`);
    } catch {
      setSaveError(
        mode === 'draft'
          ? 'Failed to save podcast draft. Please try again.'
          : 'Failed to submit podcast. Please try again.',
      );
    } finally {
      setSaving(false);
      setSavingMode(null);
    }
  }

  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    if (isDraftDisabled || saving) return;
    void savePodcast('draft');
  }

  if (loadingEdit) {
    return (
      <div className={`ux4g-container-fluid ${styles.page}`}>
        <p className="ux4g-text ux4g-fs-16">Loading podcast…</p>
      </div>
    );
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
            {isEditMode ? 'Edit Podcast' : 'Upload Podcast'}
          </span>
        </nav>

        <header className={styles.header}>
          <h1
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            {isEditMode ? 'Edit Podcast' : 'Upload Podcast'}
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            Upload conversations and episodes featuring youth experiences and
            success journeys.
          </p>
        </header>

        {loadError ? (
          <p className={`ux4g-text ux4g-fs-14 ${styles.fieldError}`} role="alert">
            {loadError}
          </p>
        ) : null}

        {step === 1 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="podcast-step-1"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              <div>
                <h2
                  id="podcast-step-1"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Podcast Details
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Basic information displayed on podcast cards and detail page.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.title}
                >
                  Podcast Title
                  <span className={styles.required}>*</span>
                </label>
                <div
                  className={`ux4g-input ${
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
                    placeholder="Enter podcast title"
                    maxLength={TITLE_MAX}
                    required
                    aria-invalid={Boolean(errors.title) || undefined}
                    aria-describedby={
                      errors.title ? `${ids.title}-error` : undefined
                    }
                  />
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

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.shortDesc}
                >
                  Short Description
                  <span className={styles.required}>*</span>
                </label>
                <PlainShortDescriptionInput
                  id={ids.shortDesc}
                  value={shortDescription}
                  onChange={(value) => {
                    setShortDescription(value.slice(0, SHORT_DESC_MAX));
                    clearFieldError('shortDescription');
                  }}
                  placeholder="Write a short introduction about this podcast"
                  maxLength={SHORT_DESC_MAX}
                  required
                  invalid={Boolean(errors.shortDescription)}
                  describedBy={
                    errors.shortDescription
                      ? `${ids.shortDesc}-error`
                      : undefined
                  }
                  ariaLabel="Short Description"
                  showCounter={false}
                />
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

              <div className={styles.field}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  id={`${ids.categories}-label`}
                >
                  Category
                  <span className={styles.required}>*</span>
                </span>
                <div
                  id={ids.categories}
                  className={`${styles.chipRow} ${
                    errors.categories ? styles.chipRowInvalid : ''
                  }`}
                  role="group"
                  aria-labelledby={`${ids.categories}-label`}
                  aria-invalid={Boolean(errors.categories) || undefined}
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
                      onClick={() => {
                        setCategory(item);
                        clearFieldError('categories');
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {errors.categories ? (
                  <p
                    id={`${ids.categories}-error`}
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.categories}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                >
                  Podcast Thumbnail
                </span>
                <MediaFileUploadZone
                  inputId={ids.thumb}
                  files={thumbFiles}
                  onChange={handleThumbFilesChange}
                  accept={COVER_IMAGE_ACCEPT}
                  hint={`File type: ${COVER_IMAGE_TYPE_LABEL} · Max size: 5 MB`}
                  dropTitle="Drop file here"
                  listLabel="Uploaded thumbnail"
                  maxSizeBytes={COVER_MAX_BYTES}
                  maxSizeError="Thumbnail must be 5 MB or smaller."
                  acceptError={`Thumbnail must be ${COVER_IMAGE_TYPE_LABEL} only.`}
                  invalid={Boolean(errors.thumbnail)}
                  externalError={errors.thumbnail}
                />
                {thumbUploading ? (
                  <p className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.sectionHint}`}>
                    Uploading thumbnail…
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
                onClick={() => void goNext()}
                disabled={thumbUploading}
              >
                Next
              </button>
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="podcast-step-2"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2
                  id="podcast-step-2"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Episode Information
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Podcast media and participant details.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.link}
                >
                  Podcast Link
                  <span className={styles.required}>*</span>
                </label>
                <div
                  className={`ux4g-input ${
                    errors.podcastLink ? styles.inputInvalid : ''
                  }`}
                >
                  <input
                    id={ids.link}
                    className="ux4g-input-input"
                    type="url"
                    value={podcastLink}
                    onChange={(event) => {
                      setPodcastLink(sanitizeUrlFieldValue(event.target.value));
                      clearFieldError('podcastLink');
                    }}
                    placeholder="Paste podcast link"
                    required
                    aria-invalid={Boolean(errors.podcastLink) || undefined}
                    aria-describedby={
                      errors.podcastLink ? `${ids.link}-error` : undefined
                    }
                  />
                </div>
                {errors.podcastLink ? (
                  <p
                    id={`${ids.link}-error`}
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.podcastLink}
                  </p>
                ) : null}
              </div>

              <div className={styles.guestsBlock}>
                <h3
                  className={`ux4g-text ux4g-fs-16 ux4g-fw-semibold ux4g-lh-24 ${styles.guestsHeading}`}
                >
                  Guests / Speakers
                </h3>

                <div className={styles.guestRows}>
                  {guests.map((guest, index) => {
                    const imageId = `${ids.link}-guest-img-${guest.id}`;
                    const showRemove = guests.length > 1;
                    return (
                      <div key={guest.id} className={styles.guestRow}>
                        <div className={styles.guestField}>
                          <label
                            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
                            htmlFor={`${guest.id}-name`}
                          >
                            Guest Name
                          </label>
                          <PlainShortDescriptionInput
                            id={`${guest.id}-name`}
                            singleLine
                            showCounter={false}
                            value={guest.name}
                            onChange={(value) =>
                              setGuests((prev) =>
                                updateGuest(prev, guest.id, { name: value }),
                              )
                            }
                            placeholder="Enter guest name"
                            maxLength={120}
                            ariaLabel="Guest Name"
                          />
                        </div>

                        <div className={styles.guestField}>
                          <label
                            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
                            htmlFor={`${guest.id}-location`}
                          >
                            Location
                          </label>
                          <PlainShortDescriptionInput
                            id={`${guest.id}-location`}
                            singleLine
                            showCounter={false}
                            value={guest.location}
                            onChange={(value) =>
                              setGuests((prev) =>
                                updateGuest(prev, guest.id, { location: value }),
                              )
                            }
                            placeholder="Enter location"
                            maxLength={120}
                            ariaLabel="Location"
                          />
                        </div>

                        <div className={styles.guestField}>
                          <label
                            className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.guestLabel}`}
                            htmlFor={`${guest.id}-designation`}
                          >
                            Designation
                          </label>
                          <PlainShortDescriptionInput
                            id={`${guest.id}-designation`}
                            singleLine
                            showCounter={false}
                            value={guest.designation}
                            onChange={(value) =>
                              setGuests((prev) =>
                                updateGuest(prev, guest.id, {
                                  designation: value,
                                }),
                              )
                            }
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
                          <label
                            className={`${styles.profileUpload} ${
                              guest.imagePreviewUrl
                                ? styles.profileUploadHasImage
                                : ''
                            }`}
                            htmlFor={imageId}
                          >
                            {guest.imagePreviewUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                              <img
                                src={guest.imagePreviewUrl}
                                alt=""
                                className={styles.profileThumb}
                              />
                            ) : (
                              <PersonIcon />
                            )}
                          </label>
                          <input
                            id={imageId}
                            className={styles.fileInput}
                            type="file"
                            accept={COVER_IMAGE_ACCEPT}
                            onChange={(event) => {
                              setGuestImage(guest.id, event.target.files?.[0]);
                              event.target.value = '';
                            }}
                          />
                        </div>

                        {showRemove ? (
                          <div className={styles.guestRemoveWrap}>
                            <button
                              type="button"
                              className={`ux4g-btn ux4g-btn-secondary ux4g-btn-sm ${styles.guestRemoveBtn}`}
                              onClick={() => removeGuest(guest.id)}
                              aria-label={`Remove guest ${index + 1}`}
                              title="Remove guest"
                            >
                              <TrashIcon />
                              Remove
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {guestImageError ? (
                  <p className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`} role="alert">
                    {guestImageError}
                  </p>
                ) : null}

                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-secondary ux4g-btn-sm ${styles.addGuestBtn}`}
                  onClick={() =>
                    setGuests((prev) => [...prev, createEmptyGuest()])
                  }
                >
                  + Add Guest
                </button>
              </div>
            </div>

            <div className={styles.actions}>
              <button type="button" className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`} onClick={goBack}>
                ← Back
              </button>
              <button
                type="button"
                className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
                onClick={() => void goNext()}
              >
                Next
              </button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="podcast-step-3"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                3
              </span>
              <div>
                <h2
                  id="podcast-step-3"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  About &amp; Visibility
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Additional information and publishing controls
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.about}
                >
                  About The Episode
                  <span className={styles.required}>*</span>
                </label>
                <StoryRichTextEditor
                  id={ids.about}
                  value={about}
                  onChange={(html) => {
                    setAbout(html);
                    clearFieldError('about');
                  }}
                  required
                  invalid={Boolean(errors.about)}
                  describedBy={errors.about ? ids.aboutError : undefined}
                  ariaLabel="About the episode"
                  placeholderVariant="plain"
                  placeholder="Describe the episode journey, discussion highlights and key takeaways..."
                />
                {errors.about ? (
                  <p
                    id={ids.aboutError}
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.about}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.publishDate}
                >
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
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.publishDate}
                  </p>
                ) : null}
              </div>
            </div>

            <div className={styles.actions}>
              <button type="button" className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`} onClick={goBack}>
                ← Back
              </button>
              <div className={styles.actionsRight}>
                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
                  onClick={onSaveDraft}
                  disabled={isDraftDisabled || saving || thumbUploading}
                >
                  {savingMode === 'draft' ? 'Saving…' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`}
                  onClick={() => void savePodcast('submit')}
                  disabled={saving || thumbUploading}
                >
                  {savingMode === 'submit' ? 'Submitting…' : 'Submit'}
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </div>
      {draftSaved ? (
        <Toast
          type="success"
          message="Podcast saved as draft successfully."
          duration={3000}
          onClose={() => setDraftSaved(false)}
        />
      ) : null}
      {saveError ? (
        <Toast
          type="error"
          message={saveError}
          duration={5000}
          onClose={() => setSaveError('')}
        />
      ) : null}
    </div>
  );
}
