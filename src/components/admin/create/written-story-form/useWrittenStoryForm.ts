'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type RefObject,
  type SetStateAction,
} from 'react';

import { useApp } from '@/contexts/context';
import { invalidateMyStoriesListCache } from '@/lib/admin/my-stories-list-cache';
import {
  resolveMyStoriesHrefForWrittenForm,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import type { MediaUploadFile } from '@/data/reel-media-form';
import {
  getWrittenStoryTagsForCategory,
  listWrittenStoryCategories,
  resolveWrittenAuthorTypeValue,
  EMPTY_WRITTEN_STORY_CATEGORY_TAGS,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';
import { createArticle, getArticle, updateArticle } from '@/lib/api/articles';
import { uploadArticleImageToS3, uploadBlogImageToS3 } from '@/lib/api/blogs';
import {
  fetchWrittenStoryDetails,
  postBlog,
  toPersistedDraftBlogStatus,
  updateBlogContent,
  BLOG_MODERATION_STATUS,
} from '@/lib/api/blog-moderation';
import {
  fetchMasterDistricts,
  fetchMasterStates,
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { getWrittenStoryCategoryTagsMap } from '@/lib/api/written-story-categories';
import { decodeUrlId } from '@/lib/id-crypto';
import {
  existingCoverFileFromArticle,
  mapArticleApiToFormPrefill,
} from '@/lib/mappers/article-to-create-payload';
import {
  existingCoverFileFromBlog,
  mapBlogApiToFormPrefill,
} from '@/lib/mappers/blog-to-create-payload';
import {
  resolveDistrictIdByName,
  resolveStateIdByName,
} from '@/lib/mappers/location-context';
import { mapWrittenStoryToCreateArticle } from '@/lib/mappers/written-story-to-article';
import {
  ensurePostableBlogPayload,
  mapWrittenStoryToCreateBlog,
  mapWrittenStoryToUpdateBlog,
} from '@/lib/mappers/written-story-to-blog';
import {
  AUTHOR_BIO_MAX,
  firstErrorField,
  toPlainAuthorBio,
  toTypingPlainAuthorBio,
  validateWrittenStoryStep,
  type WrittenStoryErrors,
  type WrittenStoryField,
} from '@/lib/validation/written-story';

import type { WrittenStoryFormActions, WrittenStoryFormMeta } from './types';
import {
  allFieldOrder,
  buildWrittenStoryFormIds,
  focusWrittenStoryField,
  step1Fields,
  step3Fields,
  stepForField,
  todayIsoDate,
} from './utils';

export type WrittenStoryFormFields = {
  storyType: string;
  setStoryType: (value: string) => void;
  title: string;
  setTitle: (value: string) => void;
  shortDescription: string;
  setShortDescription: (value: string) => void;
  category: string;
  tags: string[];
  tagsMenuOpen: boolean;
  tagsControlRef: RefObject<HTMLDivElement | null>;
  coverFiles: MediaUploadFile[];
  setCoverFiles: Dispatch<SetStateAction<MediaUploadFile[]>>;
  setArticleUploadPath: Dispatch<SetStateAction<string>>;
  blogCoverImagePath: string;
  coverUploading: boolean;
  handleCoverFilesChange: (files: MediaUploadFile[]) => void;
  authorBio: string;
  setAuthorBio: (value: string) => void;
  authorBioPlain: string;
  setAuthorBioPlain: (value: string) => void;
  body: string;
  setBody: (value: string) => void;
  authorName: string;
  authorType: string;
  state: string;
  district: string;
  onStateChange: (value: string) => void;
  onDistrictChange: (value: string) => void;
  publishDate: string;
};

export type UseWrittenStoryFormResult = WrittenStoryFormMeta &
  WrittenStoryFormFields &
  WrittenStoryFormActions & {
    setErrors: Dispatch<SetStateAction<WrittenStoryErrors>>;
    setSubmitError: Dispatch<SetStateAction<string | null>>;
    setSuccessToast: Dispatch<SetStateAction<string | null>>;
  };

type EditTarget = { kind: 'blog' | 'article'; id: number };

function useStrictEditTarget(): {
  editTarget: EditTarget | null;
  invalidToken: boolean;
} {
  const searchParams = useSearchParams();
  const idParam = (searchParams.get('id') ?? '').trim();

  if (!idParam) {
    return { editTarget: null, invalidToken: false };
  }

  const decoded = decodeUrlId(idParam);
  if (decoded) {
    return { editTarget: decoded, invalidToken: false };
  }

  return { editTarget: null, invalidToken: true };
}

function resolveInitialStoryType(
  editTarget: EditTarget | null,
  managementTypeParam: ReturnType<typeof resolveMyStoriesTypeParam>,
): string {
  if (editTarget?.kind === 'blog') return 'Blog';
  if (editTarget?.kind === 'article') return 'Article';
  return managementTypeParam === 'written' ? 'Blog' : 'Article';
}

export function useWrittenStoryForm(): UseWrittenStoryFormResult {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeFromUrl = searchParams.get('type');
  const managementTypeParam = resolveMyStoriesTypeParam(typeFromUrl);
  const { editTarget, invalidToken } = useStrictEditTarget();
  const editBlogId =
    editTarget?.kind === 'blog' ? String(editTarget.id) : '';
  const editArticleId =
    editTarget?.kind === 'article' ? String(editTarget.id) : '';
  const isEditMode = editTarget != null;
  const { user } = useApp();
  const formId = useId();
  const ids = useMemo(() => buildWrittenStoryFormIds(formId), [formId]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<WrittenStoryErrors>({});
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = isSavingDraft || isSubmitting;
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingArticle, setLoadingArticle] = useState(isEditMode);
  const [articleUploadPath, setArticleUploadPath] = useState('');
  const [storyStatus, setStoryStatus] = useState<number | string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const isDraftDisabled = useMemo(() => {
    if (hasSubmitted) return true;
    if (storyStatus == null) return false;
    const numStatus = Number(storyStatus);
    const strStatus = String(storyStatus).trim().toLowerCase();

    if (numStatus === 1 || numStatus === 2 || numStatus === 3) return true;
    if (strStatus && strStatus !== 'draft' && strStatus !== '4') return true;

    return false;
  }, [storyStatus, hasSubmitted]);

  const [storyType, setStoryTypeState] = useState(() =>
    resolveInitialStoryType(editTarget, managementTypeParam),
  );
  const [title, setTitleState] = useState('');
  const [shortDescription, setShortDescriptionState] = useState('');

  const isArticle = storyType === 'Article';

  const setTitle = (val: string) => {
    setTitleState(isArticle && val.length > 100 ? val.slice(0, 100) : val);
  };

  const setShortDescription = (val: string) => {
    setShortDescriptionState(
      isArticle && val.length > 250 ? val.slice(0, 250) : val,
    );
  };
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagsMenuOpen, setTagsMenuOpen] = useState(false);
  const tagsControlRef = useRef<HTMLDivElement>(null);
  const [coverFiles, setCoverFiles] = useState<MediaUploadFile[]>([]);
  const [blogCoverImagePath, setBlogCoverImagePath] = useState('');
  const [coverUploading, setCoverUploading] = useState(false);
  const [authorBio, setAuthorBioState] = useState('');
  const [authorBioPlain, setAuthorBioPlain] = useState('');
  // Strip HTML during live typing but keep the user's spacing — collapsing/
  // trimming happens in toPlainAuthorBio at prefill and when building the payload.
  const setAuthorBio = useCallback((value: string) => {
    const plain = toTypingPlainAuthorBio(value);
    setAuthorBioState(
      plain.length > AUTHOR_BIO_MAX ? plain.slice(0, AUTHOR_BIO_MAX) : plain,
    );
  }, []);

  useEffect(() => {
    if (!authorBio || !/[<>]/.test(authorBio)) return;
    const plain = toTypingPlainAuthorBio(authorBio);
    if (plain !== authorBio) setAuthorBio(plain);
  }, [authorBio, setAuthorBio]);

  const [categoryTagsMap, setCategoryTagsMap] =
    useState<WrittenStoryCategoryTagsMap>(EMPTY_WRITTEN_STORY_CATEGORY_TAGS);

  const [body, setBody] = useState('');
  const [authorName, setAuthorName] = useState('');
  const authorCountryRef = useRef('');
  const [authorType, setAuthorType] = useState('youth');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [stateLocked, setStateLocked] = useState(false);
  const [districtLocked, setDistrictLocked] = useState(false);
  const [publishDate, setPublishDate] = useState(() => todayIsoDate());

  const isBlog = storyType === 'Blog';
  const myStoriesHref = useMemo(
    () =>
      resolveMyStoriesHrefForWrittenForm({
        typeFromUrl,
        editTargetKind: editTarget?.kind ?? null,
        storyTypeLabel: storyType,
      }),
    [typeFromUrl, editTarget?.kind, storyType],
  );
  const [masterStates, setMasterStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [masterDistricts, setMasterDistricts] = useState<MasterDistrict[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);

  const storyCategories = useMemo(
    () => listWrittenStoryCategories(categoryTagsMap),
    [categoryTagsMap],
  );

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

  const selectedDistrictId = useMemo(() => {
    const id = Number(district);
    return Number.isFinite(id) && id > 0 ? id : 0;
  }, [district]);

  const selectedStateLabel = useMemo(
    () => stateOptions.find((item) => item.id === selectedStateId)?.label ?? '',
    [selectedStateId, stateOptions],
  );

  const selectedDistrictLabel = useMemo(
    () =>
      districtOptions.find((item) => item.id === selectedDistrictId)?.label ??
      '',
    [selectedDistrictId, districtOptions],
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

  useEffect(() => {
    if (!user || isEditMode) return;
    if (user.name) setAuthorName(user.name);
    // Always set a valid Nodal/Youth/Partner label (never leave "" or legacy labels).
    setAuthorType(resolveWrittenAuthorTypeValue(user.type));
    setPublishDate(todayIsoDate());
  }, [user, isEditMode]);

  useEffect(() => {
    if (isEditMode) return;
    setPublishDate(todayIsoDate());
  }, [isEditMode, step]);

  useEffect(() => {
    if (isEditMode || stateOptions.length === 0) return;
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
    // Profile id present but missing from master JSON — unlock for manual pick.
    setStateLocked(false);
    setState((prev) => (prev === nextState ? '' : prev));
  }, [user?.state_id, stateOptions, isEditMode]);

  useEffect(() => {
    if (isEditMode || districtOptions.length === 0) return;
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
  }, [user?.district_id, user?.city_id, districtOptions, isEditMode]);

  useEffect(() => {
    if (!isEditMode) {
      setLoadingArticle(false);
      setLoadError(null);
      setStep(1);
      setErrors({});
      setIsSavingDraft(false);
      setIsSubmitting(false);
      setSubmitError(null);
      setDraftSaved(false);
      setArticleUploadPath('');
      setStoryStatus(null);
      setHasSubmitted(false);
      setStoryTypeState('Article');
      setTitleState('');
      setShortDescriptionState('');
      setCategory('');
      setTags([]);
      setTagsMenuOpen(false);
      setCoverFiles([]);
      setBlogCoverImagePath('');
      setCoverUploading(false);
      setAuthorBio('');
      setBody('');
      setAuthorName(user?.name ?? '');
      setAuthorType(resolveWrittenAuthorTypeValue(user?.type));
      const profileStateId = user?.state_id;
      const profileDistrictId = user?.district_id || user?.city_id;
      setState(profileStateId ? String(profileStateId) : '');
      setDistrict(profileDistrictId ? String(profileDistrictId) : '');
      setStateLocked(Boolean(profileStateId));
      setDistrictLocked(Boolean(profileDistrictId));
      setPublishDate(todayIsoDate());
      return;
    }

    if (invalidToken) {
      setLoadingArticle(false);
      return;
    }

    let cancelled = false;
    setLoadingArticle(true);
    setLoadError(null);
    setStep(1);
    setErrors({});
    setDraftSaved(false);
    setHasSubmitted(false);
    setState('');
    setDistrict('');
    setStateLocked(false);
    setDistrictLocked(false);

    if (editBlogId) {
      fetchWrittenStoryDetails(editBlogId)
        .then(async (details) => {
          if (cancelled) return;
          if (!details?.blog) {
            setLoadError('Failed to load blog for editing.');
            return;
          }
          const prefill = mapBlogApiToFormPrefill(details.blog);
          setStoryStatus(
            details.blog.blog_status ??
              (details.blog as { status?: number | string }).status ??
              null,
          );
          setStoryTypeState('Blog');
          setTitle(prefill.title);
          setBody(prefill.bodyHtml);
          setCategory(prefill.category);
          setTags(prefill.tags);
          setAuthorBio(toPlainAuthorBio(prefill.authorBio));
          setAuthorName(prefill.authorName);
          authorCountryRef.current = String(
            details.blog.author_country ?? '',
          ).trim();
          setPublishDate(todayIsoDate());
          setBlogCoverImagePath(prefill.blogCoverImagePath);
          const existingCover = existingCoverFileFromBlog(details.blog);
          setCoverFiles(existingCover ? [existingCover] : []);

          let stateId = prefill.authorStateId;
          let districtId = prefill.authorCityId;
          const stateLabel = details.blog.state?.trim() ?? '';
          const districtLabel = details.blog.district?.trim() ?? '';

          try {
            if (stateId <= 0 && stateLabel) {
              const states =
                masterStates.length > 0
                  ? masterStates
                  : await fetchMasterStates();
              stateId = resolveStateIdByName(states, stateLabel) ?? 0;
            }
            if (districtId <= 0 && districtLabel && stateId > 0) {
              const districts = await fetchMasterDistricts(stateId);
              districtId = resolveDistrictIdByName(districts, districtLabel) ?? 0;
            }
          } catch {
            // Keep selects empty if CDN masters are unavailable.
          }

          if (cancelled) return;

          if (stateId > 0) {
            setState(String(stateId));
            setStateLocked(true);
          } else {
            setState('');
            setStateLocked(false);
          }
          if (districtId > 0) {
            setDistrict(String(districtId));
            setDistrictLocked(true);
          } else {
            setDistrict('');
            setDistrictLocked(false);
          }
        })
        .catch((error) => {
          if (cancelled) return;
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Failed to load blog for editing.',
          );
        })
        .finally(() => {
          if (!cancelled) setLoadingArticle(false);
        });

      return () => {
        cancelled = true;
      };
    }

    if (!editArticleId) {
      setLoadingArticle(false);
      return;
    }

    getArticle(editArticleId)
      .then((article) => {
        if (cancelled) return;
        const prefill = mapArticleApiToFormPrefill(article);
        setStoryStatus(
          article.article_status ??
            (article as { status?: number | string }).status ??
            null,
        );
        setStoryTypeState('Article');
        setTitle(prefill.title ? prefill.title.slice(0, 100) : '');
        setShortDescription(
          prefill.shortDescription ? prefill.shortDescription.slice(0, 250) : '',
        );
        setAuthorBio(toPlainAuthorBio(prefill.authorBio || ''));
        setBody(prefill.bodyHtml);
        setCategory(prefill.category);
        setTags(prefill.tags);
        setAuthorName(prefill.authorName);
        setAuthorType(
          resolveWrittenAuthorTypeValue(
            prefill.authorType || user?.type,
          ),
        );
        setPublishDate(prefill.publishDate);
        setArticleUploadPath(prefill.articleUploadPath);
        const existingCover = existingCoverFileFromArticle(article);
        setCoverFiles(existingCover ? [existingCover] : []);
        if (prefill.authorStateId > 0) {
          setState(String(prefill.authorStateId));
          setStateLocked(true);
        } else {
          setState('');
          setStateLocked(false);
        }
        if (prefill.authorDistrictId > 0) {
          setDistrict(String(prefill.authorDistrictId));
          setDistrictLocked(true);
        } else {
          setDistrict('');
          setDistrictLocked(false);
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Failed to load article for editing.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingArticle(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, invalidToken, editArticleId, editBlogId]);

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

  function handleCoverFilesChange(files: MediaUploadFile[]) {
    clearFieldError('cover');

    if (!files.length) {
      setCoverFiles([]);
      if (isBlog) {
        setBlogCoverImagePath('');
      } else {
        setArticleUploadPath('');
      }
      return;
    }

    const picked = files[0];
    if (!picked?.file) {
      setCoverFiles(files);
      return;
    }

    setCoverFiles(files);
    setCoverUploading(true);

    const upload = isBlog ? uploadBlogImageToS3 : uploadArticleImageToS3;

    void upload(picked.file)
      .then((path) => {
        if (isBlog) {
          setBlogCoverImagePath(path);
        } else {
          setArticleUploadPath(path);
        }
        // Keep the local object-URL preview — the CDN link can lag behind the
        // upload and render a broken image. Only the CDN `path` is persisted
        // (in blogCoverImagePath / articleUploadPath) for submit.
        setCoverFiles([
          {
            id: picked.id,
            name: picked.name,
            sizeLabel: picked.sizeLabel,
            previewUrl: picked.previewUrl,
          },
        ]);
      })
      .catch((error) => {
        setCoverFiles([]);
        if (isBlog) {
          setBlogCoverImagePath('');
        } else {
          setArticleUploadPath('');
        }
        setErrors((prev) => ({
          ...prev,
          cover:
            error instanceof Error
              ? error.message
              : 'Image upload failed. Please try again.',
        }));
      })
      .finally(() => {
        setCoverUploading(false);
      });
  }

  function getValues() {
    return {
      storyType,
      title,
      shortDescription,
      category,
      tagCount: tags.length,
      coverCount:
        coverFiles.length ||
        (isBlog ? (blogCoverImagePath ? 1 : 0) : articleUploadPath ? 1 : 0),
      authorBioHtml: authorBio,
      authorBioPlain,
      bodyHtml: body,
      authorName,
      authorType,
      state,
      district,
      publishDate: isBlog || !isEditMode ? todayIsoDate() : publishDate,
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

  function onStateChange(value: string) {
    if (stateLocked) return;
    setState(value);
    setDistrict('');
    if (districtLocked) setDistrictLocked(false);
    clearFieldError('state');
    clearFieldError('district');
  }

  function onDistrictChange(value: string) {
    if (districtLocked) return;
    setDistrict(value);
    clearFieldError('district');
  }

  function applyErrors(
    nextErrors: WrittenStoryErrors,
    focusOrder: WrittenStoryField[],
    targetStep?: 1 | 2 | 3,
  ): boolean {
    setErrors(nextErrors);
    const hasErrors = Object.keys(nextErrors).length > 0;
    if (!hasErrors) return true;

    if (targetStep && targetStep !== step) {
      setStep(targetStep);
      window.requestAnimationFrame(() => {
        const field = firstErrorField(nextErrors, focusOrder);
        if (field) focusWrittenStoryField(ids, field);
      });
    } else {
      const field = firstErrorField(nextErrors, focusOrder);
      if (field) focusWrittenStoryField(ids, field);
    }
    return false;
  }

  function setStoryType(value: string) {
    setStoryTypeState(value);
    setErrors({});
    clearFieldError('storyType');
  }

  function toggleTag(value: string) {
    setTags((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value],
    );
    clearFieldError('tags');
  }

  function selectCategory(nextCategory: string) {
    setCategory(nextCategory);
    setTags([]);
    setTagsMenuOpen(false);
    clearFieldError('category');
    clearFieldError('tags');
  }

  function goBack() {
    if (step === 1) return;
    setErrors({});
    setStep((prev) => (prev - 1) as 1 | 2 | 3);
  }

  function goNext() {
    if (coverUploading) return;

    const nextErrors = validateWrittenStoryStep(step, getValues(), 'next', isEditMode);
    const focusOrder =
      step === 1
        ? step1Fields(storyType)
        : step === 2
          ? (['body'] as WrittenStoryField[])
          : step3Fields(storyType);
    if (!applyErrors(nextErrors, focusOrder)) return;
    setErrors({});
    if (step < 3) setStep((prev) => (prev + 1) as 1 | 2 | 3);
  }

  function onPublish() {
    setHasSubmitted(true);
    void submitWrittenStory(BLOG_MODERATION_STATUS.pending);
  }

  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    void submitWrittenStory(BLOG_MODERATION_STATUS.draft);
  }

  async function submitWrittenStory(
    status:
      | typeof BLOG_MODERATION_STATUS.pending
      | typeof BLOG_MODERATION_STATUS.draft,
  ) {
    if (coverUploading) return;

    const values = getValues();
    const fieldOrder = allFieldOrder(storyType);
    const nextErrors =
      status === BLOG_MODERATION_STATUS.draft
        ? validateWrittenStoryStep(1, values, 'draft', isEditMode)
        : {
            ...validateWrittenStoryStep(1, values, 'publish', isEditMode),
            ...validateWrittenStoryStep(2, values, 'publish', isEditMode),
            ...validateWrittenStoryStep(3, values, 'publish', isEditMode),
          };

    if (Object.keys(nextErrors).length > 0) {
      const field = firstErrorField(nextErrors, fieldOrder);
      const target = field ? stepForField(storyType, field) : step;
      applyErrors(
        nextErrors,
        status === BLOG_MODERATION_STATUS.draft ? ['title'] : fieldOrder,
        target,
      );
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSuccessToast(null);
    setDraftSaved(false);
    if (status === BLOG_MODERATION_STATUS.draft) {
      setIsSavingDraft(true);
    } else {
      setIsSubmitting(true);
    }

    const persistStatus = toPersistedDraftBlogStatus(status);

    try {
      if (isBlog) {
        if (isEditMode && editBlogId) {
          await updateBlogContent(
            mapWrittenStoryToUpdateBlog({
              blogId: editBlogId,
              title,
              bodyHtml: body,
              category,
              blogCoverImage: blogCoverImagePath,
              authorCountry: authorCountryRef.current,
              authorBioHtml: authorBio,
              authorState: selectedStateLabel,
              authorDistrict: selectedDistrictLabel,
              blogStatus: persistStatus,
              user,
            }),
          );
        } else {
          const payload = ensurePostableBlogPayload({
            ...mapWrittenStoryToCreateBlog({
              title,
              bodyHtml: body,
              category,
              tags,
              authorBioHtml: authorBio,
              blogCoverImage: blogCoverImagePath,
              blogStatus: status,
              authorName,
              authorStateId: selectedStateId ?? 0,
              authorState: selectedStateLabel,
              authorCityId: selectedDistrictId,
              authorCity: selectedDistrictLabel,
              user,
            }),
            blog_status: persistStatus,
            posted_date: todayIsoDate(),
            is_admin: 0,
          });
          await postBlog(payload);
        }
      } else {
        const payload = mapWrittenStoryToCreateArticle({
          title,
          shortDescription,
          authorBio: authorBio,
          bodyHtml: body,
          category,
          tags,
          authorName,
          authorType,
          authorStateId: selectedStateId ?? 0,
          authorState: selectedStateLabel,
          authorDistrictId: selectedDistrictId,
          authorDistrict: selectedDistrictLabel,
          articleUploadPath,
          articleStatus: status,
          user,
        });

        if (isEditMode && editArticleId) {
          await updateArticle(editArticleId, payload);
        } else {
          await createArticle(payload);
        }
      }

      const msg =
        status === BLOG_MODERATION_STATUS.draft
          ? isBlog
            ? 'Blog saved as draft successfully.'
            : 'Article saved as draft successfully.'
          : isBlog
            ? 'Blog submitted for review successfully.'
            : 'Article submitted for review successfully.';

      const returnType = isBlog ? 'written' : 'article';
      writeCachedMyStoriesTypeParam(returnType);
      invalidateMyStoriesListCache(returnType);

      const sep = myStoriesHref.includes('?') ? '&' : '?';
      if (status === BLOG_MODERATION_STATUS.pending) setHasSubmitted(true);
      if (status === BLOG_MODERATION_STATUS.draft) setDraftSaved(true);
      setSuccessToast(msg);
      router.replace(`${myStoriesHref}${sep}msg=${encodeURIComponent(msg)}`);
    } catch (error) {
      const fallback =
        status === BLOG_MODERATION_STATUS.draft
          ? `Failed to save ${isBlog ? 'blog' : 'article'} draft. Please try again.`
          : `Failed to submit ${isBlog ? 'blog' : 'article'}. Please try again.`;
      const apiMessage =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : '';
      setSubmitError(apiMessage || fallback);
    } finally {
      setIsSavingDraft(false);
      setIsSubmitting(false);
    }
  }

  return {
    step,
    isEditMode,
    invalidToken,
    isBlog,
    myStoriesHref,
    loadingArticle,
    loadError,
    submitting,
    isSavingDraft,
    isSubmitting,
    submitError,
    successToast,
    draftSaved,
    isDraftDisabled,
    ids,
    errors,
    setErrors,
    statesLoading,
    districtsLoading,
    stateLocked,
    districtLocked,
    storyCategories,
    stateOptions,
    districtOptions,
    categoryTagOptions,
    tagsTriggerLabel,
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
    setCoverFiles,
    setArticleUploadPath,
    blogCoverImagePath,
    coverUploading,
    handleCoverFilesChange,
    authorBio,
    setAuthorBio,
    authorBioPlain,
    setAuthorBioPlain,
    body,
    setBody,
    authorName,
    authorType,
    state,
    district,
    onStateChange,
    onDistrictChange,
    publishDate,
    clearFieldError,
    toggleTag,
    selectCategory,
    setTags,
    setTagsMenuOpen,
    goBack,
    goNext,
    onPublish,
    onSaveDraft,
    setSubmitError,
    setSuccessToast,
  };
}
