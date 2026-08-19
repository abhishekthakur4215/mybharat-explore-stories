'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { replaceBrowserSearchParams } from '@/lib/url/replace-browser-url';

import { useWrittenStoryForm } from './useWrittenStoryForm';
import { WrittenStoryStepAuthor } from './WrittenStoryStepAuthor';
import { WrittenStoryStepContent } from './WrittenStoryStepContent';
import { WrittenStoryStepDetails } from './WrittenStoryStepDetails';
import styles from '../written-story.module.css';

function CreateWrittenStoryFormInner() {
  const form = useWrittenStoryForm();
  const { step, isEditMode, invalidToken, loadingArticle, loadError, myStoriesManagementHref } = form;

  if (invalidToken) {
    return (
      <div className={`ux4g-container-fluid ${styles.page}`}>
        <p
          className={`ux4g-text ux4g-fs-16 ux4g-fw-semibold ux4g-lh-24 ${styles.title}`}
        >
          Invalid or expired link
        </p>
        <p className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.subtitle}`}>
          Open the story again from My Stories to get a valid edit link.
        </p>
        <ReturnNavLink
          href={myStoriesManagementHref}
          className="ux4g-btn ux4g-btn-secondary ux4g-btn-md"
        >
          ← Back to My Stories
        </ReturnNavLink>
      </div>
    );
  }

  if (loadingArticle) {
    return (
      <div className={`ux4g-container-fluid ${styles.page}`}>
        <p className={`ux4g-text ux4g-fs-16 ux4g-lh-24 ${styles.subtitle}`}>
          Loading article…
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={`ux4g-container-fluid ${styles.page}`}>
        <p
          className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.fieldError}`}
          role="alert"
        >
          {loadError}
        </p>
        <ReturnNavLink
          href={myStoriesManagementHref}
          className="ux4g-btn ux4g-btn-secondary ux4g-btn-md"
        >
          ← Back to My Stories
        </ReturnNavLink>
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
          <ReturnNavLink
            href={myStoriesManagementHref}
            className="ux4g-text-primary"
          >
            My Stories
          </ReturnNavLink>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isEditMode ? 'Edit Written Story' : 'Create Written Story'}
          </span>
        </nav>

        <header className={styles.header}>
          <h1
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            {isEditMode ? 'Edit Written Story' : 'Create Written Story'}
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            {isEditMode
              ? 'Update the story details and save as draft or submit for review.'
              : 'Share inspiring journeys, achievements, and impact stories through articles.'}
          </p>
        </header>

        {step === 1 ? <WrittenStoryStepDetails form={form} /> : null}
        {step === 2 ? <WrittenStoryStepContent form={form} /> : null}
        {step === 3 ? <WrittenStoryStepAuthor form={form} /> : null}
      </div>
    </div>
  );
}

export function CreateWrittenStoryForm() {
  const searchParams = useSearchParams();
  const idParam = (searchParams.get('id') ?? '').trim();

  useEffect(() => {
    if (idParam) return;
    if (typeof window === 'undefined') return;

    const browserId = new URLSearchParams(window.location.search).get('id');
    if (!browserId?.trim()) return;

    replaceBrowserSearchParams((params) => {
      params.delete('id');
    });
  }, [idParam]);

  return <CreateWrittenStoryFormInner key={idParam || 'create-new-written-story'} />;
}
