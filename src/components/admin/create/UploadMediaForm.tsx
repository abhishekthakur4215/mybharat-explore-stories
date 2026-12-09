'use client';

import Image from 'next/image';
import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import { ChevronDownIcon } from '@/components/admin/management/AdminIcons';
import { Toast } from '@/components/ui/Toast/Toast';
import { useApp } from '@/contexts/context';
import { type MediaUploadFile } from '@/data/reel-media-form';
import {
  EMPTY_WRITTEN_STORY_CATEGORY_TAGS,
  WRITTEN_AUTHOR_TYPE_OPTIONS,
  getWrittenStoryTagsForCategory,
  listWrittenStoryCategories,
  resolveWrittenAuthorTypeValue,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';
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
  type StoredMediaType,
  type StoredVideoSource,
} from '@/lib/admin/media-local-store';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import {
  fetchMasterDistricts,
  fetchMasterStates,
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { todayIstIsoDate } from '@/lib/datetime/ist';
import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';
import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';
import { isValidHttpUrl } from '@/lib/validation/upload-podcast';

import { MediaFileUploadZone } from './MediaFileUploadZone';
import { ValidatedDateInput } from './ValidatedDateInput';
import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;
type MediaTypeOption = StoredMediaType;
type VideoSource = StoredVideoSource;

type MediaFormErrors = {
  title?: string;
  description?: string;
  category?: string;
  tags?: string;
  files?: string;
  video?: string;
  videoUrl?: string;
  state?: string;
  district?: string;
};

type ToastState = { message: string; type: 'success' | 'error' };

const MEDIA_TYPES: { value: MediaTypeOption; label: string }[] = [
  { value: 'image_gallery', label: 'Image Gallery' },
  { value: 'video_gallery', label: 'Video' },
];

const MEDIA_TITLE_MAX = 100;
const MEDIA_DESCRIPTION_MAX = 250;
const MEDIA_MIN_IMAGES = 1;
const MEDIA_MAX_IMAGES = 5;
const MEDIA_IMAGE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png';
const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
const VIDEO_MAX_BYTES = 200 * 1024 * 1024;
const CREATOR_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const DIRECT_VIDEO_EXTENSIONS = ['.mp4', '.mov', '.webm', '.m4v', '.ogg'];

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isDirectVideoUrl(value: string): boolean {
  try {
    const path = new URL(value).pathname.toLowerCase();
    return DIRECT_VIDEO_EXTENSIONS.some((ext) => path.endsWith(ext));
  } catch {
    return false;
  }
}

type UrlVideoPreview =
  | { kind: 'youtube'; id: string; embedSrc: string }
  | { kind: 'file'; src: string };

function resolveUrlVideoPreview(raw: string): UrlVideoPreview | null {
  const value = raw.trim();
  if (!value || !isHttpUrl(value)) return null;

  const youtubeId = extractYouTubeVideoId(value);
  if (youtubeId) {
    return {
      kind: 'youtube',
      id: youtubeId,
      embedSrc: `https://www.youtube.com/embed/${youtubeId}`,
    };
  }

  if (isDirectVideoUrl(value)) {
    return { kind: 'file', src: value };
  }

  return null;
}

function getVideoUrlValidationError(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Video URL is required.';
  if (!isValidHttpUrl(value)) {
    return 'Enter a valid http(s) video URL.';
  }
  if (extractYouTubeVideoId(value) || isDirectVideoUrl(value)) {
    return null;
  }
  return 'Enter a valid YouTube URL or a direct video link (.mp4, .mov, .webm, .m4v, .ogg).';
}

function toggleListItem(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function revokePreview(url?: string) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M8.5 8.5 9.8 6.5h4.4l1.3 2H18a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="2.75" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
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
    category: useId(),
    tags: useId(),
    tagsMenu: useId(),
    images: useId(),
    video: useId(),
    videoUrl: useId(),
    videoCreatorName: useId(),
    videoCreatorLocation: useId(),
    creatorImage: useId(),
    authorName: useId(),
    authorType: useId(),
    state: useId(),
    district: useId(),
    publishDate: useId(),
  };

  const initialDraft = useMemo(
    () => (editId ? getStoredMediaItem(editId) : undefined),
    [editId],
  );

  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<MediaFormErrors>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState(
    () => initialDraft?.id || editId,
  );

  // Step 1
  const [mediaType, setMediaType] = useState<MediaTypeOption>(
    () => initialDraft?.mediaType ?? 'image_gallery',
  );
  const [title, setTitle] = useState(
    () => initialDraft?.title.slice(0, MEDIA_TITLE_MAX) ?? '',
  );
  const [description, setDescription] = useState(
    () => initialDraft?.description.slice(0, MEDIA_DESCRIPTION_MAX) ?? '',
  );
  const [categoryTagsMap, setCategoryTagsMap] =
    useState<WrittenStoryCategoryTagsMap>(EMPTY_WRITTEN_STORY_CATEGORY_TAGS);
  const [category, setCategory] = useState(
    () => initialDraft?.categories[0] ?? '',
  );
  const [tags, setTags] = useState<string[]>(() => initialDraft?.tags ?? []);
  const [tagsMenuOpen, setTagsMenuOpen] = useState(false);
  const tagsControlRef = useRef<HTMLDivElement>(null);

  const storyCategories = useMemo(
    () => listWrittenStoryCategories(categoryTagsMap),
    [categoryTagsMap],
  );
  const categoryTagOptions = useMemo(
    () => getWrittenStoryTagsForCategory(category, categoryTagsMap),
    [category, categoryTagsMap],
  );
  const tagsTriggerLabel = useMemo(() => {
    if (!category) return 'Select a category first';
    if (tags.length === 0) return 'Select tags';
    if (tags.length === 1) return tags[0];
    return `${tags.length} tags selected`;
  }, [category, tags]);

  // Step 2 — Image Gallery
  const [files, setFiles] = useState<MediaUploadFile[]>(
    () =>
      initialDraft?.files.map((file) => ({
        id: file.id,
        name: file.name,
        sizeLabel: file.sizeLabel,
      })) ?? [],
  );

  // Step 2 — Video Gallery
  const [videoSource, setVideoSource] = useState<VideoSource>(
    () => initialDraft?.videoSource ?? 'file',
  );
  const [videoFiles, setVideoFiles] = useState<MediaUploadFile[]>(
    () =>
      initialDraft?.videoFiles?.map((file) => ({
        id: file.id,
        name: file.name,
        sizeLabel: file.sizeLabel,
      })) ?? [],
  );
  const [videoUrl, setVideoUrl] = useState(() => initialDraft?.videoUrl ?? '');
  const [videoUrlPreviewFailed, setVideoUrlPreviewFailed] = useState(false);
  const urlVideoPreview = useMemo(
    () => resolveUrlVideoPreview(videoUrl),
    [videoUrl],
  );
  const [videoCreatorName, setVideoCreatorName] = useState(
    () => initialDraft?.videoCreatorName ?? '',
  );
  const [creatorLocation, setCreatorLocation] = useState(
    () => initialDraft?.creatorLocation ?? '',
  );
  const [creatorImageName, setCreatorImageName] = useState<string | undefined>(
    () => initialDraft?.creatorImageName,
  );
  const [creatorImagePreview, setCreatorImagePreview] = useState<
    string | undefined
  >();
  const creatorImagePreviewRef = useRef(creatorImagePreview);
  creatorImagePreviewRef.current = creatorImagePreview;

  // Step 3 — locked from profile
  const [state, setState] = useState(() => initialDraft?.state ?? '');
  const [district, setDistrict] = useState(() => initialDraft?.district ?? '');
  const [publishDate, setPublishDate] = useState(
    () => initialDraft?.publishDate || todayIstIsoDate(),
  );

  const [masterStates, setMasterStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [districtState, setDistrictState] = useState<{
    stateId?: number;
    items: MasterDistrict[];
  }>({ stateId: undefined, items: [] });

  const authorName = user?.name || initialDraft?.creatorName || '';
  const authorTypeValue = resolveWrittenAuthorTypeValue(
    user?.type ?? initialDraft?.creatorType ?? 'youth',
  );

  useEffect(() => {
    return () => revokePreview(creatorImagePreviewRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getWrittenStoryCategoryTagsMap().then((map) => {
      if (!cancelled) setCategoryTagsMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!tagsMenuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (
        tagsControlRef.current &&
        !tagsControlRef.current.contains(event.target as Node)
      ) {
        setTagsMenuOpen(false);
      }
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setTagsMenuOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [tagsMenuOpen]);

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

  const matchedUserState = useMemo(() => {
    if (!user?.state_id || stateOptions.length === 0) return undefined;
    const candidate = String(user.state_id);
    return stateOptions.some((item) => String(item.id) === candidate)
      ? candidate
      : undefined;
  }, [user?.state_id, stateOptions]);

  const stateLocked = Boolean(matchedUserState);
  const effectiveState = matchedUserState ?? state;

  const selectedStateId = useMemo(() => {
    const id = Number(effectiveState);
    return Number.isFinite(id) && id > 0 ? id : undefined;
  }, [effectiveState]);

  const districtsLoading =
    Boolean(selectedStateId) && districtState.stateId !== selectedStateId;

  const districtOptions = useMemo(() => {
    if (!selectedStateId || districtState.stateId !== selectedStateId) {
      return [];
    }
    return districtState.items
      .map((item) => ({
        id: item.id,
        label: formatMasterName(item.name),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [districtState, selectedStateId]);

  const matchedUserDistrict = useMemo(() => {
    const userDistrictId = user?.district_id ?? user?.city_id;
    if (!userDistrictId || districtOptions.length === 0) return undefined;
    const candidate = String(userDistrictId);
    return districtOptions.some((item) => String(item.id) === candidate)
      ? candidate
      : undefined;
  }, [user?.district_id, user?.city_id, districtOptions]);

  const districtLocked = Boolean(matchedUserDistrict);
  const effectiveDistrict = matchedUserDistrict ?? district;
  const locationEditable = !stateLocked || !districtLocked;

  useEffect(() => {
    let cancelled = false;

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
    if (!selectedStateId) return;

    let cancelled = false;
    const requestedStateId = selectedStateId;

    fetchMasterDistricts(requestedStateId)
      .then((data) => {
        if (!cancelled) {
          setDistrictState({ stateId: requestedStateId, items: data });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDistrictState({ stateId: requestedStateId, items: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedStateId]);

  function onStateChange(next: string) {
    if (stateLocked) return;
    clearError('state');
    clearError('district');
    setState(next);
    setDistrict('');
  }

  function onDistrictChange(next: string) {
    if (districtLocked) return;
    clearError('district');
    setDistrict(next);
  }

  function clearError(field: keyof MediaFormErrors) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSelectCategory(nextCategory: string) {
    clearError('category');
    clearError('tags');
    if (nextCategory !== category) {
      setCategory(nextCategory);
      setTags([]);
    }
    setTagsMenuOpen(false);
  }

  function handleCreatorImagePick(file?: File) {
    if (!file) return;
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    const validType =
      type === 'image/jpeg' ||
      type === 'image/png' ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.png');
    if (!validType) {
      setToast({
        type: 'error',
        message: 'Creator image must be JPG or PNG.',
      });
      return;
    }
    if (file.size > CREATOR_IMAGE_MAX_BYTES) {
      setToast({
        type: 'error',
        message: 'Creator image must be 2 MB or smaller.',
      });
      return;
    }

    revokePreview(creatorImagePreviewRef.current);
    setCreatorImageName(file.name);
    setCreatorImagePreview(
      typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : undefined,
    );
  }

  function validateStep1(): MediaFormErrors {
    const next: MediaFormErrors = {};
    if (!title.trim()) next.title = 'Media title is required.';
    if (!description.trim()) next.description = 'Description is required.';
    if (!category) next.category = 'Select a category.';
    if (tags.length === 0) next.tags = 'Select at least one tag.';
    return next;
  }

  function validateStep2(): MediaFormErrors {
    const next: MediaFormErrors = {};
    if (mediaType === 'image_gallery') {
      if (files.length < MEDIA_MIN_IMAGES) {
        next.files = 'Upload at least one image.';
      } else if (files.length > MEDIA_MAX_IMAGES) {
        next.files = `You can upload a maximum of ${MEDIA_MAX_IMAGES} images.`;
      }
      return next;
    }

    if (videoSource === 'file') {
      if (videoFiles.length === 0) {
        next.video = 'Upload a video file.';
      }
    } else {
      const urlErr = getVideoUrlValidationError(videoUrl);
      if (urlErr) next.videoUrl = urlErr;
    }
    return next;
  }

  function validateStep3(): MediaFormErrors {
    const next: MediaFormErrors = {};
    if (!stateLocked && stateOptions.length > 0 && !effectiveState) {
      next.state = 'Select a state.';
    }
    if (!districtLocked && districtOptions.length > 0 && !effectiveDistrict) {
      next.district = 'Select a district.';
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
      setTagsMenuOpen(false);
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
      setPublishDate(todayIstIsoDate());
      setStep(3);
    }
  }

  function persistMedia(status: 'Draft' | 'Pending') {
    const saved = saveStoredMediaItem({
      id: savedDraftId || undefined,
      mediaType,
      title: title.trim() || 'Untitled Media',
      description: description.trim(),
      categories: category ? [category] : [],
      tags,
      files:
        mediaType === 'image_gallery'
          ? files.map((file) => ({
              id: file.id,
              name: file.name,
              sizeLabel: file.sizeLabel,
              previewUrl: file.previewUrl,
            }))
          : [],
      videoSource: mediaType === 'video_gallery' ? videoSource : undefined,
      videoFiles:
        mediaType === 'video_gallery' && videoSource === 'file'
          ? videoFiles.map((file) => ({
              id: file.id,
              name: file.name,
              sizeLabel: file.sizeLabel,
              previewUrl: file.previewUrl,
            }))
          : undefined,
      videoUrl:
        mediaType === 'video_gallery' && videoSource === 'url'
          ? videoUrl.trim()
          : undefined,
      videoCreatorName:
        mediaType === 'video_gallery' ? videoCreatorName.trim() : undefined,
      creatorLocation:
        mediaType === 'video_gallery' ? creatorLocation.trim() : undefined,
      creatorImageName:
        mediaType === 'video_gallery' ? creatorImageName : undefined,
      creatorName: authorName.trim() || user?.name?.trim() || '',
      creatorType: authorTypeValue,
      state: effectiveState,
      district: effectiveDistrict,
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
        message:
          mediaType === 'image_gallery'
            ? 'Please upload between 1 and 5 images before publishing.'
            : 'Please upload a video or enter a valid video URL before publishing.',
      });
      return;
    }

    const step3Errors = validateStep3();
    if (Object.keys(step3Errors).length > 0) {
      setErrors(step3Errors);
      setToast({
        type: 'error',
        message: 'Please select state and district before publishing.',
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
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                >
                  Select Media Type
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={styles.radioGroup}
                  role="radiogroup"
                  aria-label="Media type"
                >
                  {MEDIA_TYPES.map((option) => {
                    if (isEditMode && option.value !== mediaType) return null;
                    return (
                      <label
                        key={option.value}
                        className={`ux4g-radio ux4g-radio-md ${styles.radioLabel}`}
                        style={{ cursor: isEditMode ? 'default' : 'pointer' }}
                      >
                        <input
                          type="radio"
                          name="media-type"
                          className="ux4g-radio-input"
                          value={option.value}
                          checked={mediaType === option.value}
                          disabled={isEditMode}
                          onChange={() => {
                            if (isEditMode) return;
                            setMediaType(option.value);
                            clearError('files');
                            clearError('video');
                            clearError('videoUrl');
                          }}
                        />
                        <span className="ux4g-radio-control">
                          <span className="ux4g-radiomark" />
                        </span>
                        <span
                          className="ux4g-radio-label ux4g-text ux4g-fs-14"
                          style={{
                            cursor: isEditMode ? 'default' : 'pointer',
                            userSelect: 'none',
                          }}
                        >
                          {option.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.title}
                >
                  Media Title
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
                      mode: 'singleLine',
                      maxLength: MEDIA_TITLE_MAX,
                      collapseSpaces: false,
                      onClearError: () => clearError('title'),
                    })}
                    onPaste={createSanitizedPasteHandler(title, setTitle, {
                      mode: 'singleLine',
                      maxLength: MEDIA_TITLE_MAX,
                      collapseSpaces: false,
                      onClearError: () => clearError('title'),
                    })}
                    placeholder="Enter media title"
                    maxLength={MEDIA_TITLE_MAX}
                    aria-invalid={Boolean(errors.title) || undefined}
                    required
                  />
                  <span
                    className={`${styles.insideBoxCounterInput} ${
                      title.length >= MEDIA_TITLE_MAX ? styles.counterReached : ''
                    }`}
                  >
                    {title.length}/{MEDIA_TITLE_MAX}
                  </span>
                </div>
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
                  value={description}
                  onChange={(value) => {
                    clearError('description');
                    setDescription(value);
                  }}
                  invalid={Boolean(errors.description)}
                  placeholder="Write a short description about this moment"
                  maxLength={MEDIA_DESCRIPTION_MAX}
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
                >
                  {storyCategories.map((item) => {
                    const selected = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ${styles.chip} ${
                          selected ? styles.chipActive : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() => handleSelectCategory(item)}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                {errors.category ? (
                  <p
                    className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                    role="alert"
                  >
                    {errors.category}
                  </p>
                ) : null}
              </div>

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
                            onClick={() => {
                              clearError('tags');
                              setTags((prev) => toggleListItem(prev, option));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                clearError('tags');
                                setTags((prev) => toggleListItem(prev, option));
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
                            clearError('tags');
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

        {step === 2 && mediaType === 'image_gallery' ? (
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
                  maxFiles={MEDIA_MAX_IMAGES}
                  maxFilesError={`You can upload a maximum of ${MEDIA_MAX_IMAGES} images.`}
                  multiple
                  invalid={Boolean(errors.files)}
                  externalError={errors.files ?? null}
                  dropTitle="Drop file here"
                  hint="File type: JPG PNG Max size: 5 MB (Min 1, Max 5 images)"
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

        {step === 2 && mediaType === 'video_gallery' ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="media-step-2-video"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2
                  id="media-step-2-video"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Video Content
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Upload video and creator information.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                >
                  Upload Video
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={styles.videoSourceToggle}
                  role="tablist"
                  aria-label="Video source"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={videoSource === 'file'}
                    className={`${styles.videoSourceBtn} ${
                      videoSource === 'file' ? styles.videoSourceBtnActive : ''
                    }`}
                    onClick={() => {
                      setVideoSource('file');
                      setVideoUrlPreviewFailed(false);
                      clearError('videoUrl');
                    }}
                  >
                    Upload Video File
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={videoSource === 'url'}
                    className={`${styles.videoSourceBtn} ${
                      videoSource === 'url' ? styles.videoSourceBtnActive : ''
                    }`}
                    onClick={() => {
                      setVideoSource('url');
                      setVideoUrlPreviewFailed(false);
                      clearError('video');
                    }}
                  >
                    Add Video URL
                  </button>
                </div>

                {videoSource === 'file' ? (
                  <MediaFileUploadZone
                    inputId={ids.video}
                    files={videoFiles}
                    onChange={(nextFiles) => {
                      clearError('video');
                      setVideoFiles(nextFiles);
                    }}
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    dropTitle="Drop video file here"
                    hint="File type: MP4, MOV. Max 200MB"
                    listLabel="Uploaded video"
                    maxSizeBytes={VIDEO_MAX_BYTES}
                    maxSizeError="Video must be 200 MB or less. Please choose a smaller file."
                    acceptError="Only MP4 or MOV videos are allowed."
                    invalid={Boolean(errors.video)}
                    externalError={errors.video ?? null}
                  />
                ) : (
                  <div className={styles.field}>
                    <label
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                      htmlFor={ids.videoUrl}
                    >
                      Video URL
                      <span className={styles.required}>*</span>
                    </label>
                    <input
                      id={ids.videoUrl}
                      className={`${styles.input} ${
                        errors.videoUrl ? styles.inputInvalid : ''
                      }`}
                      type="url"
                      value={videoUrl}
                      onChange={(event) => {
                        const next = event.target.value;
                        setVideoUrl(next);
                        setVideoUrlPreviewFailed(false);
                        setErrors((prev) => ({
                          ...prev,
                          videoUrl: next.trim()
                            ? (getVideoUrlValidationError(next) ?? undefined)
                            : undefined,
                        }));
                      }}
                      onBlur={() => {
                        setErrors((prev) => ({
                          ...prev,
                          videoUrl: getVideoUrlValidationError(videoUrl) ?? undefined,
                        }));
                      }}
                      placeholder="Paste YouTube or direct video URL"
                      aria-invalid={Boolean(errors.videoUrl) || undefined}
                      required
                    />
                    {errors.videoUrl ? (
                      <p
                        className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                        role="alert"
                      >
                        {errors.videoUrl}
                      </p>
                    ) : null}
                    {urlVideoPreview && !videoUrlPreviewFailed ? (
                      <div className={styles.coverPreviewCard}>
                        <div className={styles.coverPreviewImageWrap}>
                          {urlVideoPreview.kind === 'youtube' ? (
                            <iframe
                              className={styles.coverPreviewEmbed}
                              src={urlVideoPreview.embedSrc}
                              title="Video preview"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          ) : (
                            <video
                              key={urlVideoPreview.src}
                              className={styles.coverPreviewImage}
                              src={urlVideoPreview.src}
                              controls
                              playsInline
                              preload="metadata"
                              aria-label="Video preview"
                              onError={() => setVideoUrlPreviewFailed(true)}
                            />
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <div className={styles.creatorBlock}>
                <h3 className={styles.creatorHeading}>CREATOR DETAILS</h3>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                      htmlFor={ids.videoCreatorName}
                    >
                      Creator Name
                    </label>
                    <input
                      id={ids.videoCreatorName}
                      className={styles.input}
                      value={videoCreatorName}
                      onChange={createSanitizedChangeHandler(
                        setVideoCreatorName,
                        {
                          getValue: () => videoCreatorName,
                          mode: 'singleLine',
                          collapseSpaces: false,
                        },
                      )}
                      onPaste={createSanitizedPasteHandler(
                        videoCreatorName,
                        setVideoCreatorName,
                        { mode: 'singleLine', collapseSpaces: false },
                      )}
                      placeholder="Enter creator name"
                      maxLength={120}
                    />
                  </div>

                  <div className={styles.field}>
                    <label
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                      htmlFor={ids.videoCreatorLocation}
                    >
                      Location
                    </label>
                    <input
                      id={ids.videoCreatorLocation}
                      className={styles.input}
                      value={creatorLocation}
                      onChange={createSanitizedChangeHandler(setCreatorLocation, {
                        getValue: () => creatorLocation,
                        mode: 'singleLine',
                        collapseSpaces: false,
                      })}
                      onPaste={createSanitizedPasteHandler(
                        creatorLocation,
                        setCreatorLocation,
                        { mode: 'singleLine', collapseSpaces: false },
                      )}
                      placeholder="Enter location"
                      maxLength={120}
                    />
                  </div>
                </div>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <span
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                    >
                      Creator Image
                    </span>
                    <div className={styles.creatorImageRow}>
                      <label
                        className={styles.creatorThumb}
                        htmlFor={ids.creatorImage}
                      >
                        {creatorImagePreview ? (
                          <Image
                            src={creatorImagePreview}
                            alt=""
                            width={48}
                            height={48}
                            unoptimized
                          />
                        ) : (
                          <CameraIcon />
                        )}
                      </label>
                      <div className={styles.creatorUploadMeta}>
                        <label
                          className={styles.creatorUploadLink}
                          htmlFor={ids.creatorImage}
                        >
                          {creatorImagePreview || creatorImageName
                            ? 'Change Profile photo'
                            : 'Upload Profile Image'}
                        </label>
                        {!creatorImagePreview && !creatorImageName ? (
                          <p className={styles.helpText}>JPG, PNG. Max 2MB</p>
                        ) : (
                          <p className={styles.helpText}>{creatorImageName}</p>
                        )}
                      </div>
                      <input
                        id={ids.creatorImage}
                        className={styles.fileInput}
                        type="file"
                        accept={MEDIA_IMAGE_ACCEPT}
                        onChange={(event) => {
                          handleCreatorImagePick(event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                </div>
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
                  Author &amp; Publishing Details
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
                  htmlFor={ids.authorName}
                >
                  Author Name
                  <span className={styles.required}>*</span>
                </label>
                <div className={`ux4g-input ${styles.readOnlyControl}`}>
                  <input
                    id={ids.authorName}
                    className={`ux4g-input-input ${styles.readOnlyField}`}
                    value={authorName}
                    readOnly
                    tabIndex={-1}
                    placeholder="Author name autofill"
                    maxLength={120}
                    autoComplete="off"
                    required
                    aria-readonly="true"
                    onFocus={(event) => event.currentTarget.blur()}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.authorType}
                >
                  Author Type
                  <span className={styles.required}>*</span>
                </label>
                <div className={`ux4g-input ${styles.readOnlyControl}`}>
                  <select
                    id={ids.authorType}
                    className={`ux4g-input-input ${styles.selectNative}`}
                    value={authorTypeValue}
                    disabled
                    required
                  >
                    {WRITTEN_AUTHOR_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label
                    className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                    htmlFor={ids.state}
                  >
                    State
                    <span className={styles.required}>*</span>
                  </label>
                  <div
                    className={`ux4g-input ${
                      stateLocked ? styles.readOnlyControl : ''
                    } ${errors.state ? styles.selectInvalid : ''}`}
                  >
                    <select
                      id={ids.state}
                      className={`ux4g-input-input ${styles.selectNative}`}
                      value={effectiveState}
                      disabled={stateLocked || statesLoading}
                      required
                      aria-invalid={Boolean(errors.state) || undefined}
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
                    <span className={styles.required}>*</span>
                  </label>
                  <div
                    className={`ux4g-input ${
                      districtLocked ? styles.readOnlyControl : ''
                    } ${errors.district ? styles.selectInvalid : ''}`}
                  >
                    <select
                      id={ids.district}
                      className={`ux4g-input-input ${styles.selectNative}`}
                      value={effectiveDistrict}
                      disabled={
                        districtLocked || !effectiveState || districtsLoading
                      }
                      required
                      aria-invalid={Boolean(errors.district) || undefined}
                      onChange={(event) => onDistrictChange(event.target.value)}
                    >
                      <option value="">
                        {!effectiveState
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
                    // Post date is fixed to today (article/blog/reel parity).
                  }}
                  required
                  disabled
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
