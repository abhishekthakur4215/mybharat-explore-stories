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
import {
  buildMyStoriesManagementHref,
  resolveMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import {
  CREATOR_TYPES,
  REEL_MEDIA_CATEGORIES,
  type MediaUploadFile,
} from '@/data/reel-media-form';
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

import { PlainShortDescriptionInput } from './written-story-form/PlainShortDescriptionInput';
import { MediaFileUploadZone } from './MediaFileUploadZone';
import styles from './written-story.module.css';

type Step = 1 | 2 | 3;
type VideoSource = 'file' | 'url';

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

function toggleCategory(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function revokePreview(url?: string) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

export function UploadReelForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const myStoriesHref = buildMyStoriesManagementHref(
    resolveMyStoriesTypeParam(searchParams.get('type')),
  );
  const ids = {
    title: useId(),
    description: useId(),
    thumb: useId(),
    video: useId(),
    videoUrl: useId(),
    creatorName: useId(),
    creatorLocation: useId(),
    creatorType: useId(),
    creatorImage: useId(),
    publishCreatorName: useId(),
    publishCreatorType: useId(),
    state: useId(),
    district: useId(),
    publishDate: useId(),
  };

  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [thumbFiles, setThumbFiles] = useState<MediaUploadFile[]>([]);

  // Step 2
  const [videoSource, setVideoSource] = useState<VideoSource>('file');
  const [videoFiles, setVideoFiles] = useState<MediaUploadFile[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [creatorLocation, setCreatorLocation] = useState('');
  const [creatorType, setCreatorType] = useState('');
  const [creatorImageName, setCreatorImageName] = useState<string | undefined>();
  const [creatorImagePreview, setCreatorImagePreview] = useState<
    string | undefined
  >();
  const creatorImagePreviewRef = useRef(creatorImagePreview);
  creatorImagePreviewRef.current = creatorImagePreview;

  // Step 3
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [publishDate, setPublishDate] = useState('');

  const [masterStates, setMasterStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [masterDistricts, setMasterDistricts] = useState<MasterDistrict[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);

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

  function setCreatorImage(file: File | undefined) {
    revokePreview(creatorImagePreview);
    if (!file) {
      setCreatorImageName(undefined);
      setCreatorImagePreview(undefined);
      return;
    }
    setCreatorImageName(file.name);
    setCreatorImagePreview(URL.createObjectURL(file));
  }

  function goBack() {
    if (step === 1) return;
    setStep((prev) => (prev - 1) as Step);
  }

  function goNext() {
    if (step < 3) setStep((prev) => (prev + 1) as Step);
  }

  function onPublish() {
    router.push(myStoriesHref);
  }

  const [draftSaved, setDraftSaved] = useState(false);

  function onSaveDraft(event?: FormEvent) {
    event?.preventDefault();
    setDraftSaved(true);
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <ReturnNavLink href={myStoriesHref}>
            My Stories
          </ReturnNavLink>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>Upload Reel</span>
        </nav>

        <header className={styles.header}>
          <h1 className={styles.title}>Upload Reel</h1>
          <p className={styles.subtitle}>
            Upload short videos highlighting youth moments, activities, and
            achievements.
          </p>
        </header>

        {step === 1 ? (
          <section className={styles.card} aria-labelledby="reel-step-1">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              <div>
                <h2 id="reel-step-1" className={styles.sectionTitle}>
                  Reel Details
                </h2>
                <p className={styles.sectionHint}>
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
                  Reel Description
                  <span className={styles.required}>*</span>
                </label>
                <PlainShortDescriptionInput
                  id={ids.description}
                  showCounter={false}
                  value={description}
                  onChange={setDescription}
                  placeholder="Write a short description about this reel"
                  maxLength={2000}
                  required
                  ariaLabel="Reel Description"
                />
              </div>

              <div className={styles.field}>
                <span className={styles.label}>
                  Category / Tags
                  <span className={styles.required}>*</span>
                </span>
                <div
                  className={styles.chipRow}
                  role="group"
                  aria-label="Category / Tags"
                >
                  {REEL_MEDIA_CATEGORIES.map((item) => {
                    const selected = categories.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`${styles.chip} ${
                          selected ? styles.chipFilled : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() =>
                          setCategories((prev) => toggleCategory(prev, item))
                        }
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.field}>
                <span className={styles.label}>
                  Reel Thumbnail
                  <span className={styles.required}>*</span>
                </span>
                <MediaFileUploadZone
                  inputId={ids.thumb}
                  files={thumbFiles}
                  onChange={setThumbFiles}
                  hint="File type: JPG PNG Max size: 5 MB"
                  dropTitle="Drop file here"
                  listLabel="Uploaded thumbnail"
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

        {step === 2 ? (
          <section className={styles.card} aria-labelledby="reel-step-2">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              <div>
                <h2 id="reel-step-2" className={styles.sectionTitle}>
                  Reel Content
                </h2>
                <p className={styles.sectionHint}>
                  Upload video and creator information.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <div
                  className={styles.sourceTabs}
                  role="tablist"
                  aria-label="Video source"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={videoSource === 'file'}
                    className={`${styles.sourceTab} ${
                      videoSource === 'file' ? styles.sourceTabActive : ''
                    }`}
                    onClick={() => setVideoSource('file')}
                  >
                    Upload Video File
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={videoSource === 'url'}
                    className={`${styles.sourceTab} ${
                      videoSource === 'url' ? styles.sourceTabActive : ''
                    }`}
                    onClick={() => setVideoSource('url')}
                  >
                    Add Video URL
                  </button>
                </div>

                {videoSource === 'file' ? (
                  <MediaFileUploadZone
                    inputId={ids.video}
                    files={videoFiles}
                    onChange={setVideoFiles}
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    hint="File type: MP4, MOV. Max 200MB"
                    dropTitle="Drop video file here"
                    listLabel="Uploaded video"
                    maxSizeBytes={200 * 1024 * 1024}
                    maxSizeError="Video must be 200 MB or less. Please choose a smaller file."
                  />
                ) : (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={ids.videoUrl}>
                      Video URL
                      <span className={styles.required}>*</span>
                    </label>
                    <input
                      id={ids.videoUrl}
                      className={styles.input}
                      type="url"
                      value={videoUrl}
                      onChange={(event) => setVideoUrl(event.target.value)}
                      placeholder="Paste video URL"
                    />
                  </div>
                )}
              </div>

              <div className={styles.creatorBlock}>
                <h3 className={styles.creatorHeading}>Creator Details</h3>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={ids.creatorName}>
                      Creator Name
                    </label>
                    <input
                      id={ids.creatorName}
                      className={styles.input}
                      value={creatorName}
                      onChange={(event) => setCreatorName(event.target.value)}
                      placeholder="Enter creator name"
                      maxLength={120}
                    />
                  </div>
                  <div className={styles.field}>
                    <label
                      className={styles.label}
                      htmlFor={ids.creatorLocation}
                    >
                      Location
                    </label>
                    <input
                      id={ids.creatorLocation}
                      className={styles.input}
                      value={creatorLocation}
                      onChange={(event) =>
                        setCreatorLocation(event.target.value)
                      }
                      placeholder="Enter location"
                      maxLength={120}
                    />
                  </div>
                </div>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={ids.creatorType}>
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

                  <div className={styles.field}>
                    <span className={styles.label}>Creator Image</span>
                    <div className={styles.creatorImageRow}>
                      <label
                        className={styles.creatorThumb}
                        htmlFor={ids.creatorImage}
                      >
                        {creatorImagePreview ? (
                          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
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
                          {creatorImageName || 'Upload Profile Image'}
                        </label>
                        <p className={styles.helpText}>JPG, PNG. Max 2MB</p>
                      </div>
                      <input
                        id={ids.creatorImage}
                        className={styles.fileInput}
                        type="file"
                        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                        onChange={(event) => {
                          setCreatorImage(event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                    </div>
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

        {step === 3 ? (
          <section className={styles.card} aria-labelledby="reel-step-3">
            <div className={styles.sectionHead}>
              <span className={styles.stepBadge} aria-hidden="true">
                3
              </span>
              <div>
                <h2 id="reel-step-3" className={styles.sectionTitle}>
                  Creator &amp; Publishing Details
                </h2>
                <p className={styles.sectionHint}>
                  Manage contributor details and story visibility.
                </p>
              </div>
            </div>

            <div className={styles.fields}>
              <div className={styles.field}>
                <label
                  className={styles.label}
                  htmlFor={ids.publishCreatorName}
                >
                  Creator Name
                </label>
                <PlainShortDescriptionInput
                  id={ids.publishCreatorName}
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
                  className={styles.label}
                  htmlFor={ids.publishCreatorType}
                >
                  Creator Type
                </label>
                <select
                  id={ids.publishCreatorType}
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
                  <label className={styles.label} htmlFor={ids.state}>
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
                  <label className={styles.label} htmlFor={ids.district}>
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
                <label className={styles.label} htmlFor={ids.publishDate}>
                  Publish Date
                </label>
                <div className={styles.dateField}>
                  <input
                    id={ids.publishDate}
                    className={styles.input}
                    type="date"
                    value={publishDate}
                    onChange={(event) => setPublishDate(event.target.value)}
                  />
                  <span className={styles.dateIcon}>
                    <CalendarIcon />
                  </span>
                </div>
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
      {draftSaved ? (
        <Toast
          message="Draft saved successfully."
          duration={3000}
          onClose={() => setDraftSaved(false)}
        />
      ) : null}
    </div>
  );
}
