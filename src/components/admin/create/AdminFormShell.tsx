'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';

import styles from './admin-form.module.css';

type AdminFormShellProps = {
  title: string;
  subtitle: string;
  breadcrumbLabel: string;
  children: ReactNode;
  preview: ReactNode;
  cancelHref?: string;
  submitLabel: string;
  onSubmit: () => void;
};

export function AdminFormShell({
  title,
  subtitle,
  breadcrumbLabel,
  children,
  preview,
  cancelHref = ADMIN_CREATE_ROUTES.management,
  submitLabel,
  onSubmit,
}: AdminFormShellProps) {
  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href={ADMIN_CREATE_ROUTES.management}>
            Success Stories Management
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>{breadcrumbLabel}</span>
        </nav>

        <header className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </header>

        <div className={styles.layout}>
          <div className={styles.formColumn}>
            {children}
            <div className={styles.actions}>
              <Link href={cancelHref} className={styles.btnSecondary}>
                Cancel
              </Link>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={onSubmit}
              >
                {submitLabel}
              </button>
            </div>
          </div>

          <aside className={styles.previewCard} aria-label="Live preview">
            <h2 className={styles.previewTitle}>Preview</h2>
            {preview}
          </aside>
        </div>
      </div>
    </div>
  );
}

type SectionCardProps = {
  step: number;
  title: string;
  hint: string;
  children: ReactNode;
};

export function SectionCard({ step, title, hint, children }: SectionCardProps) {
  return (
    <section className={styles.sectionCard}>
      <div className={styles.sectionHead}>
        <span className={styles.stepBadge} aria-hidden="true">
          {step}
        </span>
        <div>
          <h2 className={styles.sectionTitle}>{title}</h2>
          <p className={styles.sectionHint}>{hint}</p>
        </div>
      </div>
      <div className={styles.fields}>{children}</div>
    </section>
  );
}

type FieldProps = {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
};

export function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
}: FieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
        {required ? <span className={styles.required}>*</span> : null}
      </label>
      {children}
      {hint ? <p className={styles.helpText}>{hint}</p> : null}
    </div>
  );
}

type UploadZoneProps = {
  id: string;
  title: string;
  hint: string;
  accept?: string;
  fileName?: string;
  onChange: (file: File | null) => void;
};

export function UploadZone({
  id,
  title,
  hint,
  accept = 'image/*',
  fileName,
  onChange,
}: UploadZoneProps) {
  return (
    <div className={styles.uploadWrap}>
      <label className={styles.uploadZone} htmlFor={id}>
        <p className={styles.uploadTitle}>
          {fileName ? fileName : title}
        </p>
        <p className={styles.uploadHint}>{hint}</p>
      </label>
      <input
        id={id}
        className={styles.fileInput}
        type="file"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          onChange(file);
        }}
      />
    </div>
  );
}

type ChipSelectProps = {
  options: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
  ariaLabel: string;
};

export function ChipSelect({
  options,
  selected,
  onToggle,
  ariaLabel,
}: ChipSelectProps) {
  return (
    <div className={styles.chipRow} role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            className={`${styles.chip} ${active ? styles.chipActive : ''}`}
            aria-pressed={active}
            onClick={() => onToggle(option)}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

type PreviewBlockProps = {
  title: string;
  description: string;
  meta?: string;
  mediaLabel?: string;
};

export function PreviewBlock({
  title,
  description,
  meta,
  mediaLabel = 'Preview media',
}: PreviewBlockProps) {
  return (
    <>
      <div className={styles.previewMedia}>{mediaLabel}</div>
      <h3 className={styles.previewStoryTitle}>
        {title.trim() || 'Untitled'}
      </h3>
      {meta ? <p className={styles.previewMeta}>{meta}</p> : null}
      <p className={styles.previewDesc}>
        {description.trim() || 'Your description will appear here.'}
      </p>
    </>
  );
}

export { styles as adminFormStyles };
