'use client';

import { useEffect, useState } from 'react';

import { withAppBasePath } from '@/constants/constants';
import {
  CELEBRATING_STORIES_CONTENT,
  CELEBRATING_STORY_THEMES,
  IMPACT_STATS,
} from '@/data/celebrating-stories';

import styles from './celebrating-stories.module.css';

const TICKER_ITEMS = [...CELEBRATING_STORY_THEMES];
const ACTIVE_INDEX = 2;
const ANIMATING_ACTIVE_INDEX = 3;
const TICK_INTERVAL_MS = 2800;
const ANIMATION_MS = 650;

type SlotStyle = {
  opacity: number;
  fontWeight: number;
  color: string;
};

function getSlotStyle(index: number, isAnimating: boolean): SlotStyle {
  const targetActive = isAnimating ? ANIMATING_ACTIVE_INDEX : ACTIVE_INDEX;
  const distance = Math.abs(index - targetActive);

  if (distance === 0) {
    return { opacity: 1, fontWeight: 700, color: 'var(--ux4g-color-primary-600)' };
  }

  if (distance === 1) {
    return { opacity: 0.4, fontWeight: 400, color: '#091b5d' };
  }

  return { opacity: 0.15, fontWeight: 400, color: '#091b5d' };
}

export function CelebratingStoriesSection() {
  const [items, setItems] = useState(TICKER_ITEMS);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIsAnimating(true);

      window.setTimeout(() => {
        setItems((prev) => {
          const next = [...prev];
          const first = next.shift();
          if (first) next.push(first);
          return next;
        });
        setIsAnimating(false);
      }, ANIMATION_MS);
    }, TICK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  const visibleItems = items.slice(0, 6);
  const activeLabel = visibleItems[isAnimating ? ANIMATING_ACTIVE_INDEX : ACTIVE_INDEX];

  return (
    <section
      className={`ux4g-container-fluid ${styles.section}`}
      aria-labelledby="celebrating-stories-heading"
    >
      <div className={`ux4g-container-fluid ${styles.container}`}>
        <div className={styles.left}>
          <h2
            id="celebrating-stories-heading"
            className={`ux4g-text ux4g-fs-52 ux4g-fw-semibold ux4g-lh-52 ${styles.staticLabel}`}
          >
            {CELEBRATING_STORIES_CONTENT.label}
          </h2>
        </div>

        <div className={styles.right}>
          <p className={styles.srOnly} aria-live="polite">
            Currently highlighting: {activeLabel}
          </p>

          <div className={styles.tickerWindow} aria-hidden="true">
            <div
              className={`${styles.tickerTrack} ${isAnimating ? styles.trackAnimating : ''}`}
            >
              {visibleItems.map((item, index) => {
                const slotStyle = getSlotStyle(index, isAnimating);
                const isActive = isAnimating
                  ? index === ANIMATING_ACTIVE_INDEX
                  : index === ACTIVE_INDEX;

                return (
                  <div
                    key={`${item}-${index}`}
                    className={`${styles.tickerItem} ${isActive ? styles.itemActive : ''}`}
                    style={{
                      opacity: slotStyle.opacity,
                      fontWeight: slotStyle.fontWeight,
                      color: slotStyle.color,
                    }}
                  >
                    {item}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.statsSection} aria-labelledby="impact-heading">
        <div className={styles.statsHeader}>
          <h3
            id="impact-heading"
            className={`ux4g-text ux4g-fs-24 ux4g-fw-semibold ux4g-lh-28 ${styles.statsTitle}`}
          >
            MY Bharat{' '}
            <span className={`ux4g-text-primary ${styles.statsTitleHighlight}`}>
              Impact
            </span>
          </h3>
        </div>

        <ul className={styles.statsGrid}>
          {IMPACT_STATS.map((stat) => (
            <li key={stat.id} className={styles.statItem}>
              <div
                className={styles.statIconWrap}
                style={{ ['--stat-glow' as string]: stat.glow }}
              >
                <span className={styles.statGlow} aria-hidden="true" />
                <span className={styles.statIconCard}>
                  <img
                    src={withAppBasePath(stat.iconSrc)}
                    alt=""
                    width={28}
                    height={28}
                    className={styles.statIcon}
                  />
                </span>
              </div>
              <p className={styles.statValue}>{stat.value}</p>
              <p className={styles.statLabel}>{stat.label}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
