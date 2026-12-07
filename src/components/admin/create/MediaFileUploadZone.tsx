'use client';

import { useId, useRef, useState, type DragEvent } from 'react';

import {
  COVER_IMAGE_ACCEPT,
  COVER_IMAGE_TYPE_LABEL,
  formatFileSize,
  type MediaUploadFile,
} from '@/data/reel-media-form';

import { Toast } from '@/components/ui/Toast/Toast';
import styles from './written-story.module.css';

const FILE_ICON_COLORS = ['#f15b43', '#4f6bed', '#7b61ff', '#2a9d8f', '#e09f3e'];

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.webm', '.m4v'];

/**
 * Treat a file as an image if its MIME type says so OR its name ends in a known
 * image extension. Some sources (e.g. WhatsApp) deliver files with a blank or
 * non-standard `type`, so the extension fallback keeps the local preview working.
 */
function isImageFile(file: File): boolean {
  if (file.type.toLowerCase().startsWith('image/')) return true;
  const name = file.name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function isVideoFile(file: File): boolean {
  if (file.type.toLowerCase().startsWith('video/')) return true;
  const name = file.name.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function hasVideoExtension(value: string): boolean {
  const lower = value.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext) || lower.includes(`${ext}?`));
}

function isVideoUpload(item: MediaUploadFile): boolean {
  if (item.file) return isVideoFile(item.file);
  if (hasVideoExtension(item.name)) return true;
  return Boolean(item.previewUrl && hasVideoExtension(item.previewUrl));
}

function canPreviewMedia(file: File): boolean {
  return isImageFile(file) || isVideoFile(file);
}

function isAcceptedFile(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) return true;

  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) {
      return type.startsWith(`${token.slice(0, -1)}`);
    }
    return type === token;
  });
}

type MediaFileUploadZoneProps = {
  files: MediaUploadFile[];
  onChange: (files: MediaUploadFile[]) => void;
  accept?: string;
  hint?: string;
  dropTitle?: string;
  multiple?: boolean;
  listLabel?: string;
  inputId?: string;
  /** Reject files larger than this size (bytes). */
  maxSizeBytes?: number;
  /** Shown when a selected file exceeds `maxSizeBytes`. */
  maxSizeError?: string;
  /** Maximum number of files allowed when `multiple` is enabled. */
  maxFiles?: number;
  /** Shown when selecting files would exceed `maxFiles`. */
  maxFilesError?: string;
  /** Shown when file type is not allowed by `accept`. */
  acceptError?: string;
  /** Parent form validation failed for this control. */
  invalid?: boolean;
  /** Parent/required-field error (shown with upload size errors). */
  externalError?: string | null;
  disabled?: boolean;
  uploading?: boolean;
};

function CloudUploadIcon() {
  return (
    <svg
      className={styles.uploadIcon}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 22c-3.3 0-6-2.5-6-5.6 0-2.8 2-5.1 4.7-5.5C9.5 7.7 12.4 5.5 16 5.5c4.1 0 7.5 2.9 8.2 6.7 2.3.4 4 2.3 4 4.6 0 2.6-2.2 4.7-5 4.7H10Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M16 14v8M12.5 17.5 16 14l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
      <path
        d="m2.5 6 2.5 2.5 4.5-5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="m4 4 8 8M12 4l-8 8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function extLabel(name: string): string {
  const ext = name.split('.').pop()?.toUpperCase();
  return ext && ext.length <= 4 ? ext : 'FILE';
}

function UploadTrayIcon() {
  return (
    <svg
      className={styles.coverUploadBarIcon}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1M12 4v12M12 4l-4 4M12 4l4 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseCircleIcon() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M3.5 3.5l7 7M10.5 3.5l-7 7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function filesFromFileList(fileList: FileList | null): MediaUploadFile[] {
  if (!fileList?.length) return [];
  return Array.from(fileList).map((file) => ({
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()
      .toString(36)
      .slice(2, 7)}`,
    name: file.name,
    sizeLabel: formatFileSize(file.size),
    file,
    previewUrl: canPreviewMedia(file) ? URL.createObjectURL(file) : undefined,
  }));
}

/**
 * Shared upload UX matching /upload-media step 2:
 * dashed drop zone + uploaded file rows (check + remove).
 * Supports click upload and drag-and-drop.
 */
export function MediaFileUploadZone({
  files,
  onChange,
  accept = COVER_IMAGE_ACCEPT,
  hint = `File type: ${COVER_IMAGE_TYPE_LABEL} · Max size: 5 MB`,
  dropTitle = 'Drop file here',
  multiple = false,
  listLabel = 'Uploaded files',
  inputId,
  maxSizeBytes,
  maxSizeError,
  maxFiles,
  maxFilesError,
  acceptError,
  invalid,
  externalError,
  disabled = false,
  uploading = false,
}: MediaFileUploadZoneProps) {
  const autoId = useId();
  const id = inputId ?? autoId;
  const [error, setError] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const displayError = error ?? externalError ?? null;
  const maxFilesReached =
    multiple && maxFiles != null && files.length >= maxFiles;
  const uploadDisabled = disabled || uploading || maxFilesReached;

  function addFiles(fileList: FileList | null) {
    if (!fileList?.length || disabled || uploading) return;

    const selected = Array.from(fileList);
    const wrongType = selected.filter((file) => !isAcceptedFile(file, accept));
    if (wrongType.length > 0) {
      const names = wrongType.map((file) => file.name).join(', ');
      const msg =
        acceptError ??
        `Only allowed file types are accepted. Rejected: ${names}`;
      setError(msg);
      setToastError(msg);
      return;
    }

    const oversize = maxSizeBytes
      ? selected.filter((file) => file.size > maxSizeBytes)
      : [];

    if (oversize.length > 0) {
      const names = oversize.map((file) => file.name).join(', ');
      const msg =
        maxSizeError ??
        `File size must be ${formatFileSize(maxSizeBytes!)} or less. Rejected: ${names}`;
      setError(msg);
      setToastError(msg);
      return;
    }

    if (multiple && maxFiles != null && files.length + selected.length > maxFiles) {
      const msg =
        maxFilesError ?? `You can upload a maximum of ${maxFiles} files.`;
      setError(msg);
      setToastError(msg);
      return;
    }

    setError(null);
    setToastError(null);
    const next = filesFromFileList(fileList);
    if (!next.length) return;
    onChange(multiple ? [...files, ...next] : next.slice(0, 1));
  }

  function removeFile(fileId: string) {
    setError(null);
    // Release the local object URL for the removed file to avoid a memory leak.
    const removed = files.find((file) => file.id === fileId);
    if (removed?.file && removed.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    onChange(files.filter((file) => file.id !== fileId));
  }

  function onDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (uploadDisabled) return;
    dragDepthRef.current += 1;
    if (event.dataTransfer.types.includes('Files')) {
      setIsDragging(true);
    }
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  const singleCoverFile = !multiple && files.length === 1 && files[0]?.previewUrl ? files[0] : null;
  const singleCoverIsVideo = singleCoverFile ? isVideoUpload(singleCoverFile) : false;
  const uploadingLabel = singleCoverIsVideo ? 'Uploading video…' : 'Uploading cover…';
  const changeLabel = singleCoverIsVideo ? 'Change Video' : 'Change Image';
  const previewAlt = singleCoverFile
    ? singleCoverFile.name || (singleCoverIsVideo ? 'Video preview' : 'Cover preview')
    : '';

  return (
    <div className={styles.mediaUploadBlock}>
      {singleCoverFile ? (
        <div
          className={styles.coverPreviewCard}
          aria-busy={uploading || undefined}
        >
          <div className={styles.coverPreviewImageWrap}>
            {singleCoverIsVideo ? (
              <video
                className={styles.coverPreviewImage}
                src={singleCoverFile.previewUrl}
                controls
                playsInline
                preload="metadata"
                aria-label={previewAlt}
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- cover preview */
              <img
                className={styles.coverPreviewImage}
                src={singleCoverFile.previewUrl}
                alt={previewAlt}
                onError={(event) => {
                  // Never render a broken-image icon — hide a preview that fails
                  // to decode (e.g. an unreadable local blob on some devices).
                  event.currentTarget.style.display = 'none';
                }}
              />
            )}
            {uploading ? (
              <div className={styles.coverUploadOverlay} role="status">
                <span className={styles.coverUploadSpinner} aria-hidden="true" />
                <p>{uploadingLabel}</p>
              </div>
            ) : null}
          </div>
          <div className={styles.coverPreviewMetaRow}>
            <div className={styles.coverPreviewInfo}>
              {uploading ? (
                <span className={styles.coverUploadSpinner} aria-hidden="true" />
              ) : (
                <span className={styles.fileDone} aria-label="Uploaded">
                  <CheckIcon />
                </span>
              )}
              <div>
                <p className={styles.fileName}>{singleCoverFile.name}</p>
                <p className={styles.fileMeta}>
                  {uploading ? uploadingLabel : 'Uploaded'}
                </p>
              </div>
            </div>
            <div className={styles.coverPreviewActions}>
              <label
                className={styles.coverChangeBtn}
                htmlFor={disabled || uploading ? undefined : id}
                style={disabled || uploading ? { pointerEvents: 'none', opacity: 0.6 } : undefined}
              >
                {changeLabel}
              </label>
              <button
                type="button"
                className={styles.coverRemoveBtn}
                onClick={() => removeFile(singleCoverFile.id)}
                disabled={disabled || uploading}
                aria-label={`Remove ${singleCoverFile.name}`}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.uploadZone} ${
            invalid || displayError ? styles.uploadZoneInvalid : ''
          } ${isDragging ? styles.uploadZoneDragging : ''}`}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <CloudUploadIcon />
          <p className={styles.uploadTitle}>
            {uploading
              ? 'Uploading…'
              : isDragging
                ? 'Release to upload'
                : dropTitle}
          </p>
          <p className={styles.uploadHint}>{hint}</p>
          <div className={styles.uploadDivider}>Or</div>
          <label
            className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.uploadBtn} ${
              uploadDisabled ? styles.uploadBtnDisabled : ''
            }`}
            htmlFor={uploadDisabled ? undefined : id}
            aria-disabled={uploadDisabled || undefined}
            style={
              uploadDisabled ? { pointerEvents: 'none', opacity: 0.6 } : undefined
            }
          >
            <CloudUploadIcon />
            {uploading ? 'Uploading…' : 'Upload'}
          </label>
        </div>
      )}

      <input
        id={id}
        className={styles.fileInput}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={uploadDisabled}
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {toastError ? (
        <Toast
          type="error"
          message={toastError}
          duration={3000}
          onClose={() => setToastError(null)}
        />
      ) : null}

      {displayError ? (
        <p className={styles.uploadError} role="alert">
          {displayError}
        </p>
      ) : null}

      {multiple && files.length > 0 ? (
        <ul className={styles.fileList} aria-label={listLabel}>
          {files.map((file, index) => (
            <li key={file.id} className={styles.fileRow}>
              {file.previewUrl && isVideoUpload(file) ? (
                <video
                  className={styles.filePreview}
                  src={file.previewUrl}
                  muted
                  playsInline
                  preload="metadata"
                  aria-label={file.name}
                />
              ) : file.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote CDN cover preview
                <img
                  className={styles.filePreview}
                  src={file.previewUrl}
                  alt={file.name}
                />
              ) : (
                <span
                  className={styles.fileIcon}
                  style={{
                    background: FILE_ICON_COLORS[index % FILE_ICON_COLORS.length],
                  }}
                  aria-hidden="true"
                >
                  {extLabel(file.name)}
                </span>
              )}
              <div className={styles.fileInfo}>
                <p className={styles.fileName}>{file.name}</p>
                <p className={styles.fileMeta}>{file.sizeLabel}</p>
              </div>
              <span className={styles.fileDone} aria-label="Uploaded">
                <CheckIcon />
              </span>
              <button
                type="button"
                className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.fileRemove}`}
                onClick={() => removeFile(file.id)}
                aria-label={`Remove ${file.name}`}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
