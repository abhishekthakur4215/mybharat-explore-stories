import Image from '@/components/ui/AppImage';

import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import type { DetailPageContent } from '@/types/detail';

import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailPodcastEngagement } from './DetailPodcastEngagement';
import { DetailPodcastPlayer } from './DetailPodcastPlayer';
import { DetailPodcastRelated } from './DetailPodcastRelated';
import { DetailPodcastShareBar } from './DetailPodcastShareBar';
import styles from './detail-podcast.module.css';

type PodcastDetailViewProps = {
  content: DetailPageContent;
  /** Hide public-page chrome when embedded in moderation review. */
  embedded?: boolean;
};

function formatDurationLabel(duration?: string): string | null {
  if (!duration) return null;
  const trimmed = duration.trim();
  if (/watch/i.test(trimmed)) return trimmed;
  return `${trimmed} Watch`;
}

function formatCountLabel(value: string, unit: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (new RegExp(unit, 'i').test(trimmed)) return trimmed;
  return `${trimmed} ${unit}`;
}

function PlaySmallIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <path d="M5 3.5v9l8-4.5-8-4.5z" fill="currentColor" />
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

function formatEpisodeBadge(episode?: string): string | null {
  if (!episode?.trim()) return null;
  const trimmed = episode.trim();
  if (/^episode\b/i.test(trimmed)) return trimmed.toUpperCase();
  const number = trimmed.replace(/^ep\b\.?\s*/i, '');
  return `EPISODE ${number}`;
}

export function PodcastDetailView({
  content,
  embedded = false,
}: PodcastDetailViewProps) {
  const tags = content.tags?.length ? content.tags : content.tag ? [content.tag] : [];
  const durationLabel = formatDurationLabel(content.duration);
  const viewsLabel = content.views ? formatCountLabel(content.views, 'Views') : '';
  const likesRaw = content.likes?.trim() ?? '';
  const likesLabel =
    likesRaw && likesRaw !== '—' && !/^—\s*Likes$/i.test(likesRaw)
      ? formatCountLabel(likesRaw, 'Likes')
      : '';
  const episodeBadge = formatEpisodeBadge(content.episode);
  const hasPeople = Boolean(content.guests?.length || content.interviewer);

  return (
    <div className={embedded ? `ux4g-container-fluid ${styles.page} ${styles.pageEmbedded}` : `ux4g-container-fluid ${styles.page}`}>
      <main
        id={embedded ? undefined : 'main-content'}
        className={embedded ? styles.mainEmbedded : styles.main}
      >
        <div className={embedded ? styles.containerEmbedded : `ux4g-container-fluid ${styles.container}`}>
          {embedded ? null : <DetailBreadcrumb content={content} />}

          <article>
            <div className={styles.heroRow}>
              <div className={styles.coverWrapper}>
                <Image
                  src={content.imageSrc}
                  alt={content.imageAlt}
                  fill
                  priority
                  sizes="374px"
                  className={styles.coverImage}
                />
              </div>

              <div className={styles.heroContent}>
                <div className={styles.heroTop}>
                  {episodeBadge ? (
                    <span className={styles.episodeBadge}>{episodeBadge}</span>
                  ) : null}
                  <div className={styles.tags}>
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className={`ux4g-tag-outline-neutral ux4g-bg-neutral-elevated ${styles.tag}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <h1
                    className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
                  >
                    {content.title}
                  </h1>
                  {content.description?.trim() ? (
                    <p
                      className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.description}`}
                    >
                      {content.description}
                    </p>
                  ) : null}
                </div>

                <div className={styles.heroBottom}>
                  <div className={styles.metaRow}>
                    <span className={styles.metaAuthor}>{content.author}</span>
                    {content.date?.trim() ? (
                      <>
                        <span className={styles.metaDivider} aria-hidden="true" />
                        <span className={styles.metaItem}>
                          <CalendarIcon />
                          {content.date}
                        </span>
                      </>
                    ) : null}
                    {durationLabel ? (
                      <>
                        <span className={styles.metaDivider} aria-hidden="true" />
                        <span className={styles.metaItem}>
                          <PlaySmallIcon />
                          {durationLabel}
                        </span>
                      </>
                    ) : null}
                    {!embedded && viewsLabel ? (
                      <>
                        <span className={styles.metaDivider} aria-hidden="true" />
                        <span className={styles.metaItem}>
                          <EyeIcon />
                          {viewsLabel}
                        </span>
                      </>
                    ) : null}
                    {!embedded && likesLabel ? (
                      <>
                        <span className={styles.metaDivider} aria-hidden="true" />
                        <span className={styles.metaItem}>
                          <UnlikeIcon size={16} />
                          {likesLabel}
                        </span>
                      </>
                    ) : null}
                  </div>

                  {embedded ? null : (
                    <DetailPodcastShareBar
                      title={content.title}
                      description={
                        content.description || content.body[0] || ''
                      }
                    />
                  )}
                </div>
              </div>
            </div>

            <div className={styles.mediaRow}>
              <DetailPodcastPlayer content={content} />
            </div>

            <div className={`ux4g-card ${styles.summaryBox}`}>
              <div className={`ux4g-card-body ${styles.summaryInner}`}>
                <h2
                  className={`ux4g-card-title ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.summaryTitle}`}
                >
                  {content.summaryTitle || 'About The Episode'}
                </h2>
                <div className={styles.summaryBody}>
                  {content.body.map((paragraph, index) => (
                    <p
                      key={index}
                      className="ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            {hasPeople ? (
              <aside className={styles.peoplePanel} aria-label="Podcast guests and interviewer">
                {content.guests?.length ? (
                  <div className={styles.peopleGroup}>
                    <h2
                      id="podcast-guests-heading"
                      className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.guestsTitle}`}
                    >
                      Guests
                    </h2>
                    <ul className={styles.guestsList} aria-labelledby="podcast-guests-heading">
                      {content.guests.map((guest) => (
                        <li key={`${guest.name}-${guest.location ?? guest.role}`} className={styles.guestItem}>
                          {guest.imageSrc ? (
                            <div className={`ux4g-avatar ux4g-avatar-xl ${styles.guestAvatar}`}>
                              <Image
                                src={guest.imageSrc}
                                alt={guest.imageAlt}
                                fill
                                sizes="64px"
                                className={styles.guestAvatarImage}
                              />
                            </div>
                          ) : null}
                          <div className={styles.guestInfo}>
                            <p
                              className={`ux4g-text ux4g-fs-16 ux4g-fw-semibold ux4g-lh-20 ${styles.guestName}`}
                            >
                              {guest.location
                                ? `${guest.name} , ${guest.location}`
                                : guest.name}
                            </p>
                            <p
                              className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.guestRole}`}
                            >
                              {guest.role}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {content.interviewer ? (
                  <div className={styles.peopleGroup}>
                    <h2
                      id="podcast-interviewer-heading"
                      className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.guestsTitle}`}
                    >
                      Interviewer
                    </h2>
                    <ul className={styles.guestsList} aria-labelledby="podcast-interviewer-heading">
                      <li className={styles.guestItem}>
                        {content.interviewer.imageSrc ? (
                          <div className={`ux4g-avatar ux4g-avatar-xl ${styles.guestAvatar}`}>
                            <Image
                              src={content.interviewer.imageSrc}
                              alt={content.interviewer.imageAlt}
                              fill
                              sizes="64px"
                              className={styles.guestAvatarImage}
                            />
                          </div>
                        ) : null}
                        <div className={styles.guestInfo}>
                          <p
                            className={`ux4g-text ux4g-fs-16 ux4g-fw-semibold ux4g-lh-20 ${styles.guestName}`}
                          >
                            {content.interviewer.name}
                          </p>
                          <p
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.guestRole}`}
                          >
                            {content.interviewer.role}
                          </p>
                        </div>
                      </li>
                    </ul>
                  </div>
                ) : null}
              </aside>
            ) : null}
          </article>

          {embedded ? null : <DetailPodcastEngagement content={content} />}

          {embedded ? null : <DetailPodcastRelated content={content} />}
        </div>
      </main>
    </div>
  );
}
