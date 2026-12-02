'use client';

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

import { Toast } from '@/components/ui/Toast/Toast';
import { useApp } from '@/contexts/context';
import {
  buildMyStoriesManagementHref,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import { invalidateMyStoriesListCache } from '@/lib/admin/my-stories-list-cache';
import { type MediaUploadFile } from '@/data/reel-media-form';
import {
<<<<<<< Updated upstream
  createReel,
  fetchReel,
=======
>>>>>>> Stashed changes
  isReelsApiConfigured,
  REEL_IMAGES_FOLDER,
  REEL_VIDEOS_FOLDER,
  toCreatorTypeCode,
  toPublishAt,
  updateReel,
  uploadReelMedia,
  type PostReelPayload,
  type ReelStatus,
  type ReelUploadFolder,
} from '@/lib/api/reels';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import {
  EMPTY_WRITTEN_STORY_CATEGORY_TAGS,
<<<<<<< Updated upstream
  WRITTEN_AUTHOR_TYPE_OPTIONS,
  getWrittenStoryTagsForCategory,
  listWrittenStoryCategories,
  resolveWrittenAuthorTypeValue,
  writtenAuthorTypeLabel,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
import { unpackReelDescription } from '@/lib/mappers/reel-description';
import { todayIstIsoDate } from '@/lib/datetime/ist';
=======
  getWrittenStoryTagsForCategory,
  listWrittenStoryCategories,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';
>>>>>>> Stashed changes
import { ChevronDownIcon } from '@/components/admin/management/AdminIcons';
import {
  fetchMasterDistricts,
  fetchMasterStates,
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';
import { isValidHttpUrl } from '@/lib/validation/upload-podcast';

import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';

import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import { StoryRichTextEditor } from './StoryRichTextEditor';
import { ValidatedDateInput } from './ValidatedDateInput';
import { MediaFileUploadZone } from './MediaFileUploadZone';
import { stripHtmlText } from '@/lib/validation/written-story';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;
type VideoSource = 'file' | 'url';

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

/** YouTube watch/shorts/youtu.be or a direct video file URL. */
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

<<<<<<< Updated upstream
=======
function CalendarIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
      <rect
        x="2.5"
        y="4"
        width="15"
        height="13"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2.5 8.5h15M6.5 2.5v3M13.5 2.5v3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

>>>>>>> Stashed changes
function toggleCategory(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

const IMAGE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png';
const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024;
const CREATOR_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

type ToastState = { message: string; type: 'success' | 'error' };

function revokePreview(url?: string) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

function publishAtToDateInput(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return todayIstIsoDate();
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? todayIstIsoDate();
}

export function UploadReelForm() {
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
    longDescription: useId(),
    thumb: useId(),
    video: useId(),
    videoSource: useId(),
    videoUrl: useId(),
    creatorImage: useId(),
    publishCreatorName: useId(),
    publishCreatorType: useId(),
    state: useId(),
    district: useId(),
    publishDate: useId(),
    category: useId(),
    tags: useId(),
    tagsMenu: useId(),
  };

  const [step, setStep] = useState<Step>(1);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /**
   * Id of the reel created by "Save as Draft" on this form. Later saves / Publish update
   * that reel instead of calling /post-reel again (which would create a duplicate row).
   */
  const [savedDraftId, setSavedDraftId] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(isEditMode);
  const [loadError, setLoadError] = useState('');

  // Step 1
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
<<<<<<< Updated upstream
  const [longDescription, setLongDescription] = useState('');
=======
>>>>>>> Stashed changes
  // Category -> Tags, same as the blog form (CDN categories-tags.json master).
  const [categoryTagsMap, setCategoryTagsMap] =
    useState<WrittenStoryCategoryTagsMap>(EMPTY_WRITTEN_STORY_CATEGORY_TAGS);
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState<string[]>([]);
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
  const [thumbFiles, setThumbFiles] = useState<MediaUploadFile[]>([]);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbUploading, setThumbUploading] = useState(false);

  // Step 2
  const [videoSource, setVideoSource] = useState<VideoSource>('file');
  const [videoFiles, setVideoFiles] = useState<MediaUploadFile[]>([]);
  const [videoUrlError, setVideoUrlError] = useState('');
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState('');
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoUrlPreviewFailed, setVideoUrlPreviewFailed] = useState(false);
  const urlVideoPreview = useMemo(
    () => resolveUrlVideoPreview(videoUrl),
    [videoUrl],
  );
  const [creatorName, setCreatorName] = useState('');
  const [creatorLocation, setCreatorLocation] = useState('');
  const [creatorType, setCreatorType] = useState('youth');
  const [creatorImageName, setCreatorImageName] = useState<string | undefined>();
  const [creatorImageFile, setCreatorImageFile] = useState<File | undefined>();
  const [creatorImageUrl, setCreatorImageUrl] = useState('');
  const [creatorUploading, setCreatorUploading] = useState(false);
  const [creatorImagePreview, setCreatorImagePreview] = useState<
    string | undefined
  >();
  const creatorImagePreviewRef = useRef(creatorImagePreview);
  creatorImagePreviewRef.current = creatorImagePreview;

  // Step 3 — creator/location locked from getYouthProfile when available
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [stateLocked, setStateLocked] = useState(false);
  const [districtLocked, setDistrictLocked] = useState(false);
  const [publishDate, setPublishDate] = useState(() => todayIstIsoDate());

  const [masterStates, setMasterStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [masterDistricts, setMasterDistricts] = useState<MasterDistrict[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const creatorTypeValue = resolveWrittenAuthorTypeValue(creatorType);
  const locationEditable = !stateLocked || !districtLocked;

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

  useEffect(() => {
    if (!editId) {
      setLoadingEdit(false);
      setLoadError('');
      return;
    }
    let cancelled = false;
    setLoadingEdit(true);
    setLoadError('');
    void fetchReel(editId)
      .then((reel) => {
        if (cancelled) return;
        if (!reel) {
          setLoadError('Could not load this reel for editing.');
          return;
        }
        setTitle(String(reel.title ?? '').trim());
        const unpacked = unpackReelDescription(
          typeof reel.description === 'string' ? reel.description : undefined,
          typeof reel.long_description === 'string'
            ? reel.long_description
            : undefined,
        );
        setDescription(unpacked.shortDescription);
        setLongDescription(unpacked.longDescription);
        setCategory(String(reel.category_name ?? '').trim());
        setTags(
          parseTagNamesFromApi({
            tag_name:
              typeof reel.tag_name === 'string' ? reel.tag_name : undefined,
            tags: reel.tags ?? undefined,
          }),
        );
        const thumb = String(reel.thumbnail_url ?? '').trim();
        setThumbnailUrl(thumb);
        if (thumb) {
          setThumbFiles([
            {
              id: `existing-thumb-${editId}`,
              name: 'Thumbnail',
              sizeLabel: '',
              previewUrl: thumb,
            },
          ]);
        }
        const video = String(reel.video_url ?? '').trim();
        const source = String(reel.video_source ?? '').toUpperCase();
        if (source === 'URL' || (video && !source)) {
          const looksFile = /\.(mp4|mov|webm|m4v|ogg)(\?|$)/i.test(video);
          if (source === 'URL' || (video && !looksFile)) {
            setVideoSource('url');
            setVideoUrl(video);
            setUploadedVideoUrl('');
            setVideoFiles([]);
          } else {
            setVideoSource('file');
            setUploadedVideoUrl(video);
            setVideoUrl('');
            if (video) {
              setVideoFiles([
                {
                  id: `existing-video-${editId}`,
                  name: 'Video',
                  sizeLabel: '',
                  previewUrl: video,
                },
              ]);
            }
          }
        } else if (video) {
          setVideoSource('file');
          setUploadedVideoUrl(video);
          setVideoUrl('');
          setVideoFiles([
            {
              id: `existing-video-${editId}`,
              name: 'Video',
              sizeLabel: '',
              previewUrl: video,
            },
          ]);
        }
        setCreatorName(String(reel.creator_name ?? '').trim());
        setCreatorLocation(String(reel.creator_location ?? '').trim());
        setCreatorType(
          resolveWrittenAuthorTypeValue(String(reel.creator_type ?? '')),
        );
        const creatorImage = String(
          reel.creator_profile_image_url ?? reel.creator_image_url ?? '',
        ).trim();
        setCreatorImageUrl(creatorImage);
        if (creatorImage) {
          setCreatorImagePreview(creatorImage);
          setCreatorImageName('Creator image');
        }
        if (typeof reel.state_code === 'string' && reel.state_code.trim()) {
          setState(reel.state_code.trim());
        }
        if (typeof reel.district_code === 'string' && reel.district_code.trim()) {
          setDistrict(reel.district_code.trim());
        }
        setPublishDate(
          publishAtToDateInput(reel.publish_at ?? reel.published_at),
        );
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Could not load this reel for editing.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingEdit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId]);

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

  // Prefill creator fields from getYouthProfile (via App context), same as article/blog.
  useEffect(() => {
    if (!user) return;
    if (user.name) setCreatorName(user.name);
    setCreatorType(resolveWrittenAuthorTypeValue(user.type));
    setPublishDate(todayIstIsoDate());

    const profilePic = (user.profile_pic || user.logoImage || '').trim();
    if (!profilePic) return;
    // Seed once from profile; skip if the user already picked/replaced an image.
    setCreatorImageUrl((prev) => prev || profilePic);
    setCreatorImagePreview((prev) => prev || profilePic);
    setCreatorImageName((prev) => prev || 'Profile photo');
  }, [user]);

  useEffect(() => {
    setPublishDate(todayIstIsoDate());
  }, [step]);

  useEffect(() => {
    if (stateOptions.length === 0) return;
    if (!user?.state_id) {
      setStateLocked(false);
      return;
    }
    const nextState = String(user.state_id);
    if (stateOptions.some((item) => String(item.id) === nextState)) {
      setState(nextState);
      setStateLocked(true);
      return;
    }
    setStateLocked(false);
    setState((prev) => (prev === nextState ? '' : prev));
  }, [user?.state_id, stateOptions]);

  useEffect(() => {
    if (districtOptions.length === 0) return;
    const userDistrictId = user?.district_id ?? user?.city_id;
    if (!userDistrictId) {
      setDistrictLocked(false);
      return;
    }
    const nextDistrict = String(userDistrictId);
    if (districtOptions.some((item) => String(item.id) === nextDistrict)) {
      setDistrict(nextDistrict);
      setDistrictLocked(true);
      return;
    }
    setDistrictLocked(false);
    setDistrict((prev) => (prev === nextDistrict ? '' : prev));
  }, [user?.district_id, user?.city_id, districtOptions]);

  useEffect(() => {
    const parts = [
      stateOptions.find((item) => String(item.id) === state)?.label,
      districtOptions.find((item) => String(item.id) === district)?.label,
    ].filter(Boolean);
    if (parts.length) setCreatorLocation(parts.join(', '));
  }, [state, district, stateOptions, districtOptions]);

  function onStateChange(next: string) {
    if (stateLocked) return;
    setState(next);
    setDistrict('');
    if (districtLocked) setDistrictLocked(false);
  }

  function onDistrictChange(next: string) {
    if (districtLocked) return;
    setDistrict(next);
  }

  function handleThumbFilesChange(files: MediaUploadFile[]) {
    if (!files.length) {
      setThumbFiles([]);
      setThumbnailUrl('');
      setThumbUploading(false);
      return;
    }

    const picked = files[0];
    if (!picked?.file) {
      setThumbFiles(files);
      return;
    }

    setThumbFiles(files);
    setThumbUploading(true);
    setThumbnailUrl('');

    void uploadReelMedia(picked.file, REEL_IMAGES_FOLDER)
      .then((fileUrl) => {
        setThumbnailUrl(fileUrl);
        setThumbFiles([
          {
            id: picked.id,
            name: picked.name,
            sizeLabel: picked.sizeLabel,
            previewUrl: picked.previewUrl,
          },
        ]);
      })
      .catch((error) => {
        setThumbFiles([]);
        setThumbnailUrl('');
        setToast({
          type: 'error',
          message:
            error instanceof Error && error.message
              ? error.message
              : 'Thumbnail upload failed. Please try again.',
        });
      })
      .finally(() => {
        setThumbUploading(false);
      });
  }

  function handleVideoFilesChange(files: MediaUploadFile[]) {
    if (!files.length) {
      setVideoFiles([]);
      setUploadedVideoUrl('');
      setVideoUploading(false);
      return;
    }

    const picked = files[0];
    if (!picked?.file) {
      setVideoFiles(files);
      return;
    }

    setVideoFiles(files);
    setVideoUploading(true);
    setUploadedVideoUrl('');

    void uploadReelMedia(picked.file, REEL_VIDEOS_FOLDER)
      .then((fileUrl) => {
        setUploadedVideoUrl(fileUrl);
        setVideoFiles([
          {
            id: picked.id,
            name: picked.name,
            sizeLabel: picked.sizeLabel,
            previewUrl: picked.previewUrl,
          },
        ]);
      })
      .catch((error) => {
        setVideoFiles([]);
        setUploadedVideoUrl('');
        setToast({
          type: 'error',
          message:
            error instanceof Error && error.message
              ? error.message
              : 'Video upload failed. Please try again.',
        });
      })
      .finally(() => {
        setVideoUploading(false);
      });
  }

  function setCreatorImage(file: File | undefined) {
    if (file && file.size > CREATOR_IMAGE_MAX_BYTES) {
      setToast({
        type: 'error',
        message: 'Creator image must be 2 MB or less.',
      });
      return;
    }
    revokePreview(creatorImagePreview);
    setCreatorImageFile(file);
    setCreatorImageUrl('');
    if (!file) {
      setCreatorImageName(undefined);
      setCreatorImagePreview(undefined);
      setCreatorUploading(false);
      return;
    }
    setCreatorImageName(file.name);
    setCreatorImagePreview(URL.createObjectURL(file));
    setCreatorUploading(true);

    void uploadReelMedia(file, REEL_IMAGES_FOLDER)
      .then((fileUrl) => {
        setCreatorImageUrl(fileUrl);
        setCreatorImageFile(undefined);
      })
      .catch((error) => {
        revokePreview(creatorImagePreviewRef.current);
        setCreatorImageFile(undefined);
        setCreatorImageName(undefined);
        setCreatorImagePreview(undefined);
        setCreatorImageUrl('');
        setToast({
          type: 'error',
          message:
            error instanceof Error && error.message
              ? error.message
              : 'Creator image upload failed. Please try again.',
        });
      })
      .finally(() => {
        setCreatorUploading(false);
      });
  }

  function goBack() {
    if (step === 1) return;
    setStep((prev) => (prev - 1) as Step);
  }

  function goNext() {
    if (step < 3) setStep((prev) => (prev + 1) as Step);
  }

  /** Required fields per backend: draft needs a title; submit/publish needs all of these. */
  function missingFields(status: ReelStatus): string[] {
    const missing: string[] = [];
    if (!title.trim()) missing.push('Reel Title');
    if (status === 'DRAFT') return missing;
<<<<<<< Updated upstream
    if (!description.trim()) missing.push('Short Description');
    if (!stripHtmlText(longDescription)) missing.push('Long Description');
    if (!category) missing.push('Category');
    if (!tags.length) missing.push('Tags');
    if (!thumbnailUrl.trim()) missing.push('Reel Thumbnail');
    if (videoSource === 'file') {
      if (!uploadedVideoUrl.trim()) missing.push('Video file');
    } else {
      const urlError = getVideoUrlValidationError(videoUrl);
      if (urlError) missing.push('Video URL');
=======
    if (!description.trim()) missing.push('Reel Description');
    if (!category) missing.push('Category');
    if (!tags.length) missing.push('Tags');
    if (!thumbFiles[0]?.file) missing.push('Reel Thumbnail');
    if (videoSource === 'file' ? !videoFiles[0]?.file : !videoUrl.trim()) {
      missing.push(videoSource === 'file' ? 'Video file' : 'Video URL');
>>>>>>> Stashed changes
    }
    if (!creatorName.trim()) missing.push('Creator Name');
    return missing;
  }

  /** Safety fallback if a File is still present without a CDN URL. */
  async function ensureUploadedUrl(
    existingUrl: string,
    file: File | undefined,
    folder: ReelUploadFolder,
  ): Promise<string | undefined> {
    if (existingUrl.trim()) return existingUrl.trim();
    if (!file) return undefined;
    return uploadReelMedia(file, folder);
  }

  async function submitReel(status: ReelStatus) {
    if (submitting || thumbUploading || videoUploading || creatorUploading) {
      if (thumbUploading || videoUploading || creatorUploading) {
        setToast({
          type: 'error',
          message: 'Please wait for media upload to finish.',
        });
      }
      return;
    }
    if (!isReelsApiConfigured()) {
      setToast({
        type: 'error',
        message: 'Reels API is not configured (NEXT_PUBLIC_STORIES_API_BASE_URL).',
      });
      return;
    }
    if (videoSource === 'url') {
      const urlError = getVideoUrlValidationError(videoUrl);
      setVideoUrlError(urlError ?? '');
      if (urlError && status !== 'DRAFT') {
        setToast({ type: 'error', message: urlError });
        return;
      }
    } else {
      setVideoUrlError('');
    }

    const missing = missingFields(status);
    if (missing.length) {
      setToast({
        type: 'error',
        message: `Please fill: ${missing.join(', ')}.`,
      });
      return;
    }
    setSubmitting(true);
    try {
      const payload: PostReelPayload = { title: title.trim(), status };
<<<<<<< Updated upstream
      const shortText = description.trim();
      const longHtml = longDescription.trim();
      const longPlain = stripHtmlText(longHtml);
      if (shortText) payload.description = shortText;
      if (longPlain) payload.long_description = longHtml;
      if (category) payload.category_name = category;
      if (tags.length) payload.tags = tags;

      const resolvedThumb = await ensureUploadedUrl(
        thumbnailUrl,
        thumbFiles[0]?.file,
        REEL_IMAGES_FOLDER,
      );
      if (resolvedThumb) {
        // Save exactly as uploaded — adding a dot points at an object that doesn't exist.
        payload.thumbnail_url = resolvedThumb;
      }

      if (videoSource === 'file') {
        const resolvedVideo = await ensureUploadedUrl(
          uploadedVideoUrl,
          videoFiles[0]?.file,
          REEL_VIDEOS_FOLDER,
        );
        if (resolvedVideo) {
          payload.video_source = 'UPLOAD';
          payload.video_url = resolvedVideo;
        }
      } else if (videoUrl.trim()) {
=======
      if (description.trim()) payload.description = description.trim();
      if (category) payload.category_name = category;
      if (tags.length) payload.tags = tags;
      if (thumbnailFile) payload.thumbnail_url = await uploadOnce(thumbnailFile);
      if (videoSource === 'file' && videoFile) {
        payload.video_source = 'UPLOAD';
        payload.video_url = await uploadOnce(videoFile);
      } else if (videoSource === 'url' && videoUrl.trim()) {
>>>>>>> Stashed changes
        payload.video_source = 'URL';
        payload.video_url = videoUrl.trim();
      }

      if (creatorName.trim()) payload.creator_name = creatorName.trim();
      const creatorTypeCode = toCreatorTypeCode(
        writtenAuthorTypeLabel(creatorTypeValue),
      );
      if (creatorTypeCode) payload.creator_type = creatorTypeCode;
      if (creatorLocation.trim()) payload.creator_location = creatorLocation.trim();
      const resolvedCreatorImage = await ensureUploadedUrl(
        creatorImageUrl,
        creatorImageFile,
        REEL_IMAGES_FOLDER,
      );
      if (resolvedCreatorImage) {
        payload.creator_image_url = resolvedCreatorImage;
      }
      if (state) payload.state_code = state;
      if (district) payload.district_code = district;
      const publishAt = toPublishAt(publishDate);
      if (publishAt) payload.publish_at = publishAt;
      const existingId = editId || savedDraftId;
      if (existingId) {
        await updateReel({ ...payload, id: existingId });
      } else {
        const created = await createReel(payload);
        if (created.id) setSavedDraftId(created.id);
      }
      writeCachedMyStoriesTypeParam('reel');
      invalidateMyStoriesListCache('reel');
      if (status === 'PENDING' || status === 'PUBLISHED' || isEditMode) {
        router.push(buildMyStoriesManagementHref('reel'));
        return;
      }
      setToast({ type: 'success', message: 'Draft saved successfully.' });
    } catch (error) {
      setToast({
        type: 'error',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Something went wrong. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  function onPublish() {
    // Publish submits for moderation review (Pending), same as blog/podcast.
    void submitReel('PENDING');
  }


  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    void submitReel('DRAFT');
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
            {isEditMode ? 'Edit Reel' : 'Upload Reel'}
          </span>
        </nav>

        <header className={styles.header}>
          <h1
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            {isEditMode ? 'Edit Reel' : 'Upload Reel'}
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            {isEditMode
              ? 'Update your reel details, media, and publishing information.'
              : 'Upload short videos highlighting youth moments, activities, and achievements.'}
          </p>
        </header>

        {loadingEdit ? (
          <p className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`} role="status">
            Loading reel for editing…
          </p>
        ) : null}
        {loadError ? (
          <p className={`ux4g-text ux4g-fs-14 ux4g-lh-20`} role="alert" style={{ color: '#b42318' }}>
            {loadError}
          </p>
        ) : null}

        {!loadingEdit && !loadError && step === 1 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="reel-step-1"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              <div>
                <h2
                  id="reel-step-1"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Reel Details
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Basic information displayed on reel cards and detail page.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.title}>
                  Reel Title
                  <span className={styles.required}>*</span>
                </label>
                <input
                  id={ids.title}
                  className={styles.input}
                  value={title}
                  onChange={createSanitizedChangeHandler(setTitle, {
                    getValue: () => title,
                  })}
                  onPaste={createSanitizedPasteHandler(title, setTitle)}
                  placeholder="Enter reel title"
                  maxLength={200}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={ids.description}>
                  Short Description
                  <span className={styles.required}>*</span>
                </label>
                <PlainShortDescriptionInput
                  id={ids.description}
                  showCounter={false}
                  value={description}
                  onChange={setDescription}
                  placeholder="Write a short description about this reel"
                  maxLength={500}
                  required
                  ariaLabel="Short Description"
                />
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
                  className={styles.chipRow}
                  role="group"
                  aria-labelledby={`${ids.category}-label`}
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
                        setTags([]);
                        setTagsMenuOpen(false);
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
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
                    className={styles.tagsTrigger}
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
                            onClick={() =>
                              setTags((prev) => toggleCategory(prev, option))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setTags((prev) => toggleCategory(prev, option));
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
                          onClick={() =>
                            setTags((prev) => prev.filter((item) => item !== tag))
                          }
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <p
                  className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.helpText}`}
                >
                  {category
                    ? 'Select one or more tags related to the category'
                    : 'Choose a category to see available tags'}
                </p>
              </div>

              <div className={styles.field}>
                <span className={styles.label}>
                  Reel Thumbnail
                  <span className={styles.required}>*</span>
                </span>
                <MediaFileUploadZone
                  inputId={ids.thumb}
                  files={thumbFiles}
                  onChange={handleThumbFilesChange}
                  accept={IMAGE_ACCEPT}
                  hint="File type: JPG PNG Max size: 5 MB"
                  dropTitle="Drop file here"
                  listLabel="Uploaded thumbnail"
                  maxSizeBytes={THUMBNAIL_MAX_BYTES}
                  maxSizeError="Thumbnail must be 5 MB or less."
                  acceptError="Only JPG or PNG images are allowed."
                  uploading={thumbUploading}
                  disabled={thumbUploading || submitting}
                />
              </div>

            </div>

            <div className={styles.actions}>
              <ReturnNavLink
                href={myStoriesHref}
                className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`}
              >
                ← Back
              </ReturnNavLink>
              <button type="button" className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`} onClick={goNext}>
                Next
              </button>
            </div>
          </section>
        ) : null}

        {!loadingEdit && !loadError && step === 2 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="reel-step-2"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2
                  id="reel-step-2"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Reel Content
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
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.longDescription}
                >
                  Long Description
                  <span className={styles.required}>*</span>
                </label>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  Share the complete journey. Limit: 1000 characters.
                </p>
                <StoryRichTextEditor
                  id={ids.longDescription}
                  value={longDescription}
                  onChange={setLongDescription}
                  required
                  maxLength={1000}
                  allowImages={false}
                  ariaLabel="Long Description"
                />
              </div>

              <div className={styles.field}>
                <span className={styles.label} id={ids.videoSource}>
                  Video source
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={styles.radioGroup}
                  role="radiogroup"
                  aria-labelledby={ids.videoSource}
                >
                  <label
                    className={`ux4g-radio ux4g-radio-md ${styles.radioLabel}`}
                  >
                    <input
                      type="radio"
                      name="reel-video-source"
                      className="ux4g-radio-input"
                      value="file"
                      checked={videoSource === 'file'}
                      disabled={submitting}
                      onChange={() => {
                        setVideoSource('file');
                        setVideoUrl('');
                        setVideoUrlError('');
                        setVideoUrlPreviewFailed(false);
                      }}
                    />
                    <span className="ux4g-radio-control">
                      <span className="ux4g-radiomark" />
                    </span>
                    <span className="ux4g-radio-label ux4g-text ux4g-fs-14">
                      Creator will upload the video
                    </span>
                  </label>
                  <label
                    className={`ux4g-radio ux4g-radio-md ${styles.radioLabel}`}
                  >
                    <input
                      type="radio"
                      name="reel-video-source"
                      className="ux4g-radio-input"
                      value="url"
                      checked={videoSource === 'url'}
                      disabled={submitting}
                      onChange={() => {
                        setVideoSource('url');
                        setVideoFiles([]);
                        setUploadedVideoUrl('');
                        setVideoUploading(false);
                        setVideoUrlPreviewFailed(false);
                      }}
                    />
                    <span className="ux4g-radio-control">
                      <span className="ux4g-radiomark" />
                    </span>
                    <span className="ux4g-radio-label ux4g-text ux4g-fs-14">
                      Add the URL
                    </span>
                  </label>
                </div>

                {videoSource === 'file' ? (
                  <MediaFileUploadZone
                    inputId={ids.video}
                    files={videoFiles}
                    onChange={handleVideoFilesChange}
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    hint="File type: MP4, MOV. Max 200MB"
                    dropTitle="Drop video file here"
                    listLabel="Uploaded video"
                    maxSizeBytes={200 * 1024 * 1024}
                    maxSizeError="Video must be 200 MB or less. Please choose a smaller file."
                    uploading={videoUploading}
                    disabled={videoUploading || submitting}
                  />
                ) : (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={ids.videoUrl}>
                      Video URL
                      <span className={styles.required}>*</span>
                    </label>
                    <input
                      id={ids.videoUrl}
                      className={`${styles.input} ${
                        videoUrlError ? styles.inputInvalid : ''
                      }`}
                      type="url"
                      value={videoUrl}
                      onChange={(event) => {
                        const next = event.target.value;
                        setVideoUrl(next);
                        setVideoUrlPreviewFailed(false);
                        setVideoUrlError(
                          next.trim()
                            ? getVideoUrlValidationError(next) ?? ''
                            : '',
                        );
                      }}
                      onBlur={() => {
                        if (!videoUrl.trim()) {
                          setVideoUrlError('Video URL is required.');
                          return;
                        }
                        setVideoUrlError(
                          getVideoUrlValidationError(videoUrl) ?? '',
                        );
                      }}
                      placeholder="Paste YouTube or direct video URL"
                      aria-invalid={Boolean(videoUrlError) || undefined}
                      aria-describedby={
                        videoUrlError ? `${ids.videoUrl}-error` : undefined
                      }
                      required
                    />
                    {videoUrlError ? (
                      <p
                        id={`${ids.videoUrl}-error`}
                        className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
                        role="alert"
                      >
                        {videoUrlError}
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
                        <div className={styles.coverPreviewMetaRow}>
                          <div className={styles.coverPreviewInfo}>
                            <span className={styles.fileDone} aria-label="Preview ready">
                              <svg
                                viewBox="0 0 12 12"
                                width="12"
                                height="12"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="m2.5 6 2.5 2.5 4.5-5"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </span>
                            <div>
                              <p className={styles.fileName}>
                                {urlVideoPreview.kind === 'youtube'
                                  ? 'YouTube preview'
                                  : 'Video preview'}
                              </p>
                              <p className={styles.fileMeta}>
                                Preview loaded from URL
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                    {videoUrl.trim() &&
                    !videoUrlError &&
                    !urlVideoPreview ? (
                      <p
                        className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.sectionHint}`}
                        role="status"
                      >
                        Enter a YouTube URL or a direct video file link to
                        preview.
                      </p>
                    ) : null}
                    {videoUrl.trim() && videoUrlPreviewFailed ? (
                      <p
                        className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.sectionHint}`}
                        role="status"
                      >
                        Preview unavailable for this URL. Fix the link if
                        playback fails after submit.
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              <div className={styles.creatorBlock}>
                <h3 className={styles.creatorHeading}>Creator Image</h3>
                <p className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}>
                  Loaded from your profile. You can change it if you want.
                </p>

                <div className={styles.field}>
                  <div className={styles.creatorImageRow}>
                    <label
                      className={styles.creatorThumb}
                      htmlFor={ids.creatorImage}
                    >
                      {creatorImagePreview ? (
                        // eslint-disable-next-line @next/next/no-img-element -- local blob / profile preview
                        <img src={creatorImagePreview} alt="" />
                      ) : (
                        <CameraIcon />
                      )}
                    </label>
                    <div className={styles.creatorUploadMeta}>
                      <label
                        className={styles.creatorUploadLink}
                        htmlFor={ids.creatorImage}
                      >
                        {creatorUploading
                          ? 'Uploading…'
                          : creatorImagePreview || creatorImageUrl
                            ? 'Change Profile photo'
                            : 'Upload Profile Image'}
                      </label>
                      {!creatorImagePreview && !creatorImageUrl ? (
                        <p className={styles.helpText}>JPG, PNG. Max 2MB</p>
                      ) : null}
                    </div>
                    <input
                      id={ids.creatorImage}
                      className={styles.fileInput}
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      disabled={creatorUploading || submitting}
                      onChange={(event) => {
                        setCreatorImage(event.target.files?.[0]);
                        event.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.actions}>
              <button type="button" className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.btnBack}`} onClick={goBack}>
                ← Back
              </button>
              <button type="button" className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.btnPrimary}`} onClick={goNext}>
                Next
              </button>
            </div>
          </section>
        ) : null}

        {!loadingEdit && !loadError && step === 3 ? (
          <section
            className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
            aria-labelledby="reel-step-3"
          >
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                3
              </span>
              <div>
                <h2
                  id="reel-step-3"
                  className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
                >
                  Creator &amp; Publishing Details
                </h2>
                <p
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
                >
                  {locationEditable
                    ? 'Creator name is from your profile. State and district can be selected when not available on your profile.'
                    : 'These details are auto-filled from your profile and cannot be edited.'}
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
                  htmlFor={ids.publishCreatorName}
                >
                  Creator Name
                  <span className={styles.required}>*</span>
                </label>
                <div className={`ux4g-input ${styles.readOnlyControl}`}>
                  <input
                    id={ids.publishCreatorName}
                    className={`ux4g-input-input ${styles.readOnlyField}`}
                    value={creatorName}
                    readOnly
                    tabIndex={-1}
                    placeholder="Creator name autofill"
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
                  htmlFor={ids.publishCreatorType}
                >
                  Creator Type
                  <span className={styles.required}>*</span>
                </label>
                <div className={`ux4g-input ${styles.readOnlyControl}`}>
                  <select
                    id={ids.publishCreatorType}
                    className={`ux4g-input-input ${styles.selectNative}`}
                    value={creatorTypeValue}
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
                    }`}
                  >
                    <select
                      id={ids.state}
                      className={`ux4g-input-input ${styles.selectNative}`}
                      value={state}
                      disabled={stateLocked || statesLoading}
                      required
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
                    }`}
                  >
                    <select
                      id={ids.district}
                      className={`ux4g-input-input ${styles.selectNative}`}
                      value={district}
                      disabled={
                        districtLocked || !state || districtsLoading
                      }
                      required
                      onChange={(event) =>
                        onDistrictChange(event.target.value)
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
                </div>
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
                  onChange={() => {
                    // Publish date is fixed to today (article/blog parity).
                  }}
                  required
                  disabled
                />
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
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save as Draft'}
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
          message={toast.message}
          type={toast.type}
          duration={toast.type === 'error' ? 6000 : 3000}
          onClose={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
