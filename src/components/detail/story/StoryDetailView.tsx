'use client';

import Image from '@/components/ui/AppImage';
import { useState } from 'react';

import { CalendarIcon, HeartIcon } from '@/components/icons/StoryMetaIcons';
import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import { BLOG_FALLBACK_IMAGE } from '@/lib/api/blog-config';
import type { DetailPageContent } from '@/types/detail';

import { DetailHeroImage } from './DetailHeroImage';
import styles from './detail-story.module.css';

type StoryDetailViewProps = {
  content: DetailPageContent;
  /** Hide landing chrome when embedded in moderation review. */
  embedded?: boolean;
};

function formatCountLabel(value: string, unit: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (new RegExp(unit, 'i').test(trimmed)) return trimmed;
  return `${trimmed} ${unit}`;
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M8 4.5V8l2.5 2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <path
        d="M1 8s3-5.5 7-5.5 7 5.5 7 5.5-3 5.5-7 5.5-7-5.5-7-5.5z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function AuthorAvatar({
  src,
  author,
}: {
  src?: string;
  author: string;
}) {
  const [failed, setFailed] = useState(!src);

  if (failed || !src) {
    return (
      <div
        className={`ux4g-avatar ux4g-avatar-l ${styles.authorAvatarFallback}`}
        aria-hidden="true"
      >
        {author.charAt(0).toUpperCase() || '?'}
      </div>
    );
  }

  return (
    <div className={`ux4g-avatar ux4g-avatar-l ${styles.authorAvatar}`}>
      <Image
        src={src}
        alt={author}
        fill
        sizes="48px"
        className={styles.authorAvatarImage}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function BodyBlockImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [currentSrc, setCurrentSrc] = useState(src || BLOG_FALLBACK_IMAGE);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <div className={styles.bodyImagePlaceholder} aria-hidden="true" />;
  }

  return (
    <Image
      src={currentSrc}
      alt={alt}
      width={1600}
      height={900}
      quality={100}
      sizes="(max-width: 900px) 100vw, 900px"
      className={styles.bodyImage}
      onError={() => {
        if (currentSrc !== BLOG_FALLBACK_IMAGE) {
          setCurrentSrc(BLOG_FALLBACK_IMAGE);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}

export function StoryDetailView({
  content,
  embedded = false,
}: StoryDetailViewProps) {
  const tags = content.tags?.length
    ? content.tags
    : content.tag
      ? [content.tag]
      : [];
  const likesLabel = content.likes
    ? formatCountLabel(content.likes, 'Likes')
    : '';
  const viewsLabel = content.views
    ? formatCountLabel(content.views, 'Views')
    : '';
  const hasAuthorBio = Boolean(content.authorBio || content.authorImageSrc);

  return (
    <div className={embedded ? `ux4g-container-fluid ${styles.page} ${styles.pageEmbedded}` : `ux4g-container-fluid ${styles.page}`}>
      <div className={embedded ? styles.mainEmbedded : styles.main}>
        <div className={embedded ? styles.containerEmbedded : `ux4g-container-fluid ${styles.container}`}>
          {embedded ? null : <DetailBreadcrumb content={content} />}

          <article>
            <header className={styles.header}>
              {tags.length > 0 ? (
                <div className={styles.tags}>
                  {tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <h1
                className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
              >
                {content.title}
              </h1>
              <p
                className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.description}`}
              >
                {content.description}
              </p>

              <div className={styles.metaRow}>
                <span className={styles.metaAuthor}>
                  {content.author}
                  {content.location ? `, ${content.location}` : ''}
                </span>
                {content.date ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <CalendarIcon />
                      {content.date}
                    </span>
                  </>
                ) : null}
                {content.readTime ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <ClockIcon />
                      {content.readTime}
                    </span>
                  </>
                ) : null}
                {viewsLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <EyeIcon />
                      {viewsLabel}
                    </span>
                  </>
                ) : null}
                {likesLabel ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <HeartIcon />
                      {likesLabel}
                    </span>
                  </>
                ) : null}
              </div>

              {embedded ? null : (
                <div className={styles.shareWrap}>
                  <DetailShareBar
                    shareLabel="Share this Story"
                    likeLabel="Like this Story"
                    title={content.title}
                  />
                </div>
              )}
            </header>

            <DetailHeroImage
              src={content.imageSrc}
              alt={content.imageAlt}
              fit={embedded ? 'contain' : 'cover'}
            />

            <section
              className={`ux4g-card ${styles.articleBody}`}
              aria-labelledby="story-body-heading"
            >
              <div className={`ux4g-card-body ${styles.articleBodyInner}`}>
                <h2
                  id="story-body-heading"
                  className={`ux4g-card-title ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.articleBodyTitle}`}
                >
                  {content.summaryTitle ?? 'About This Story'}
                </h2>
                <div className={styles.body}>
                  {(content.bodyBlocks?.length
                    ? content.bodyBlocks
                    : content.body.map((text) => ({
                        type: 'paragraph' as const,
                        text,
                      }))
                  ).map((block, index) =>
                    block.type === 'image' ? (
                      <figure
                        key={`image-${index}`}
                        className={styles.bodyImageFigure}
                      >
                        <div className={styles.bodyImageWrap}>
                          <BodyBlockImage
                            src={block.src}
                            alt={block.alt || content.title}
                          />
                        </div>
                      </figure>
                    ) : (
                      <p
                        key={`text-${index}`}
                        className="ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24"
                      >
                        {block.text}
                      </p>
                    ),
                  )}
                </div>
              </div>
            </section>

            {hasAuthorBio ? (
              <aside
                className={`ux4g-card ${styles.authorBio}`}
                aria-label="Author bio"
              >
                <div className={`ux4g-card-body ${styles.authorBioInner}`}>
                  <AuthorAvatar
                    src={content.authorImageSrc}
                    author={content.author}
                  />
                  {content.authorBio ? (
                    <p
                      className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary ${styles.authorBioText}`}
                    >
                      {content.authorBio}
                    </p>
                  ) : (
                    <p
                      className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary ${styles.authorBioText}`}
                    >
                      {content.author}
                    </p>
                  )}
                </div>
              </aside>
            ) : null}
          </article>
        </div>
      </div>
    </div>
  );
}
