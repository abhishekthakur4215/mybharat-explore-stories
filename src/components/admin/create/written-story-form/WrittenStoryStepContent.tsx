'use client';

import {
  uploadArticleImageToS3,
  uploadBlogImageToS3,
} from '@/lib/api/blogs';

import { StoryRichTextEditor } from '../StoryRichTextEditor';
import styles from '../written-story.module.css';

import type { UseWrittenStoryFormResult } from './useWrittenStoryForm';

type WrittenStoryStepContentProps = {
  form: UseWrittenStoryFormResult;
};

export function WrittenStoryStepContent({ form }: WrittenStoryStepContentProps) {
  const {
    ids,
    errors,
    isBlog,
    body,
    setBody,
    clearFieldError,
    goBack,
    goNext,
  } = form;

  return (
    <section
      className={`ux4g-card ux4g-bg-neutral-elevated ${styles.card}`}
      aria-labelledby="step-2-title"
    >
      <div className={styles.sectionHead}>
        <span className={styles.stepBadge} aria-hidden="true">
          2
        </span>
        <div>
          <h2
            id="step-2-title"
            className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.sectionTitle}`}
          >
            Story Content
          </h2>
          <p
            className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.sectionHint}`}
          >
            {!isBlog
              ? 'Share the complete journey. Limit: 1000 characters and 5 images.'
              : 'Share the complete journey, experience and impact created. Limit: 5000 characters.'}
          </p>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <label
            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.label}`}
            htmlFor={ids.body}
          >
            {isBlog
              ? 'Blog Description (Rich Text Editor)'
              : 'Story Description (Rich Text Editor)'}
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
            maxLength={!isBlog ? 1000 : 5000}
            maxImages={!isBlog ? 5 : undefined}
            uploadImage={isBlog ? uploadBlogImageToS3 : uploadArticleImageToS3}
            invalid={Boolean(errors.body)}
            describedBy={errors.body ? ids.bodyError : undefined}
          />
          {errors.body ? (
            <p
              id={ids.bodyError}
              className={`ux4g-text ux4g-fs-12 ux4g-lh-16 ${styles.fieldError}`}
              role="alert"
            >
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
  );
}
