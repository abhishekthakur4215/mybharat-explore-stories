import type { ModerationStatCard } from '@/types/moderation';

import {
  ModerationCheckIcon,
  ModerationClockIcon,
  ModerationRejectIcon,
} from './ModerationIcons';
import styles from './moderation.module.css';

type ModerationStatsProps = {
  cards: ModerationStatCard[];
  /** True until the first stats fetch finishes — avoid flashing placeholder zeros. */
  loading?: boolean;
};

function StatIcon({ variant }: { variant: ModerationStatCard['variant'] }) {
  if (variant === 'approved') return <ModerationCheckIcon />;
  if (variant === 'rejected') return <ModerationRejectIcon />;
  return <ModerationClockIcon />;
}

function statIconTone(variant: ModerationStatCard['variant']): string {
  if (variant === 'approved') {
    return 'ux4g-bg-success-subtle ux4g-text-success';
  }
  if (variant === 'rejected') {
    return 'ux4g-bg-error-subtle ux4g-text-error';
  }
  return 'ux4g-bg-primary-subtle ux4g-text-primary';
}

export function ModerationStats({
  cards,
  loading = false,
}: ModerationStatsProps) {
  return (
    <div
      className={styles.stats}
      role="list"
      aria-label="Moderation summary"
      aria-busy={loading || undefined}
    >
      {cards.map((card) => (
        <article
          key={card.id}
          className={`ux4g-card ux4g-card-vertical ux4g-bg-neutral-elevated ${styles.statCard}`}
          role="listitem"
        >
          <div className={`ux4g-card-body ${styles.statCardBody}`}>
            <div className={styles.statTop}>
              <span
                className={`${statIconTone(card.variant)} ${styles.statIcon}`}
                aria-hidden="true"
              >
                <StatIcon variant={card.variant} />
              </span>
              <div className={styles.statWeek}>
                {loading ? (
                  <span
                    className={styles.statSkeletonDelta}
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className={`ux4g-tag-tonal-success ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.statDelta}`}
                  >
                    {card.weekDelta}
                  </span>
                )}
                <span
                  className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ux4g-text-neutral-secondary ${styles.statWeekLabel}`}
                >
                  {card.weekLabel}
                </span>
              </div>
            </div>

            <div className={styles.statCopy}>
              <p
                className={`ux4g-card-sub-title ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ux4g-text-neutral-secondary ${styles.statLabel}`}
              >
                {card.label}
              </p>
              {loading ? (
                <p className={styles.statValue}>
                  <span
                    className={styles.statSkeletonValue}
                    aria-hidden="true"
                  />
                  <span className={styles.visuallyHidden}>Loading count</span>
                </p>
              ) : (
                <p
                  className={`ux4g-card-title ux4g-text ux4g-fs-24 ux4g-fw-semibold ux4g-lh-28 ${styles.statValue}`}
                >
                  {card.value}
                </p>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
