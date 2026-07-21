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

function statIconClass(variant: ModerationStatCard['variant']): string {
  if (variant === 'approved') return styles.statIconApproved;
  if (variant === 'rejected') return styles.statIconRejected;
  return styles.statIconPending;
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
          className={`ux4g-card ${styles.statCard}`}
          role="listitem"
        >
          <div className={styles.statTop}>
            <span
              className={`${styles.statIcon} ${statIconClass(card.variant)}`}
              aria-hidden="true"
            >
              <StatIcon variant={card.variant} />
            </span>
            <div className={styles.statWeek}>
              {loading ? (
                <span className={styles.statSkeletonDelta} aria-hidden="true" />
              ) : (
                <span className={styles.statDelta}>{card.weekDelta}</span>
              )}
              <span className={styles.statWeekLabel}>{card.weekLabel}</span>
            </div>
          </div>
          <div>
            <p className={styles.statLabel}>{card.label}</p>
            {loading ? (
              <p className={styles.statValue}>
                <span className={styles.statSkeletonValue} aria-hidden="true" />
                <span className={styles.visuallyHidden}>Loading count</span>
              </p>
            ) : (
              <p className={styles.statValue}>{card.value}</p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
