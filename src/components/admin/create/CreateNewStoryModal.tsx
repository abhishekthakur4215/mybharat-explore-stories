'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';

import {
  ListenTypeIcon,
  StoriesTypeIcon,
} from '@/components/icons/CommonDetailIcons';
import {
  ADMIN_CREATE_OPTIONS,
  type AdminCreateOption,
  type AdminCreateType,
} from '@/data/admin-create';
import {
  buildMediaUploadHref,
  buildPodcastUploadHref,
  buildWrittenStoryCreateHref,
} from '@/lib/admin/edit-hrefs';
import {
  buildMyStoriesManagementHref,
  type MyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';
import { markReturnParent } from '@/lib/navigation/return-nav';

import styles from './create-story-modal.module.css';

const CREATE_STORY_MODAL_ID = 'create-new-story-modal';

type CreateNewStoryModalProps = {
  open: boolean;
  onClose: () => void;
  managementTypeParam: MyStoriesTypeParam;
};

function TypeIcon({ type }: { type: AdminCreateType }) {
  switch (type) {
    case 'written':
      return <StoriesTypeIcon size={24} />;
    case 'podcast':
      return <ListenTypeIcon size={24} />;
    case 'reel':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="3" fill="currentColor" />
          <path d="m10.25 9.1 5.2 2.9-5.2 2.9V9.1Z" fill="#fff" />
        </svg>
      );
    case 'media':
      return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
          <rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" />
          <circle cx="9" cy="9.5" r="1.6" fill="#fff" />
          <path
            d="m4.5 16.5 4-3.5 2.8 2.2 3.2-2.8 5 4.1"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function CreateNewStoryModal({
  open,
  onClose,
  managementTypeParam,
}: CreateNewStoryModalProps) {
  const router = useRouter();
  const titleId = useId();
  const backdropRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    backdropRef.current
      ?.querySelector<HTMLElement>('button, a')
      ?.focus();

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  // UX4G runtime toggles `is-open` on Escape / backdrop / close — sync React state.
  useEffect(() => {
    const el = backdropRef.current;
    if (!el || !open) return;

    const syncClosed = () => {
      if (!el.classList.contains('is-open')) onClose();
    };

    const observer = new MutationObserver(syncClosed);
    observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [open, onClose]);

  function handleOptionClick(
    event: MouseEvent<HTMLAnchorElement>,
    option: AdminCreateOption,
  ) {
    onClose();
    const parentHref = buildMyStoriesManagementHref(managementTypeParam);
    markReturnParent(parentHref);

    if (option.id === 'written') {
      event.preventDefault();
      router.push(buildWrittenStoryCreateHref(managementTypeParam));
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      ref={backdropRef}
      id={CREATE_STORY_MODAL_ID}
      className={`ux4g-modal-backdrop ux4g-modal-backdrop-50${open ? ' is-open' : ''}`}
    >
      <div className="ux4g-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={`ux4g-modal-box ux4g-modal-m ${styles.box}`}>
          <header className="ux4g-modal-header">
            <div
              className="ux4g-modal-header-title-content ux4g-d-flex ux4g-ai-start ux4g-inline-gap-s"
              id={`${titleId}-label`}
            >
              <div className="ux4g-d-block">
                <h2 id={titleId} className="ux4g-modal-header-title">
                  Create New Story
                </h2>
                <h3 className="ux4g-modal-header-sub-heading ux4g-d-block ux4g-mt-2xs">
                  Select the type of content you want to publish on MY Bharat.
                </h3>
              </div>
            </div>
            <div className="ux4g-d-flex ux4g-inline-gap-xs ux4g-ai-center">
              <button
                type="button"
                className="ux4g-modal-close close-modal-btn"
                onClick={onClose}
                aria-label="Close"
              >
                <span className="ux4g-icon-outlined ux4g-modal-close-icon">close</span>
              </button>
            </div>
          </header>

          <div className={`ux4g-modal-body ${styles.body}`}>
            <ul className={styles.cardList}>
              {ADMIN_CREATE_OPTIONS.map((option) => (
                <li key={option.id}>
                  <Link
                    href={
                      option.id === 'written'
                        ? buildWrittenStoryCreateHref(managementTypeParam)
                        : option.id === 'podcast'
                          ? buildPodcastUploadHref(managementTypeParam)
                          : option.id === 'media'
                            ? buildMediaUploadHref(managementTypeParam)
                            : option.href
                    }
                    prefetch={false}
                    className={`${styles.card} close-modal-btn`}
                    onClick={(event) => handleOptionClick(event, option)}
                  >
                    <div className={styles.iconWrap} aria-hidden="true">
                      <TypeIcon type={option.id} />
                    </div>
                    <div className={styles.cardBody}>
                      <div className={styles.cardCopy}>
                        <h3 className={styles.cardTitle}>{option.title}</h3>
                        <p className={styles.cardDesc}>{option.description}</p>
                      </div>
                      <span className={styles.actionLink}>{option.actionLabel}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export { CREATE_STORY_MODAL_ID };
