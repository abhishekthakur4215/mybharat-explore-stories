import { LikedIcon } from '@/components/icons/CommonDetailIcons';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

export function DetailActions() {
  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.actionBtn}`}
      >
        <LikedIcon size={16} />
        Like Story
      </button>
      <button
        type="button"
        className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.actionBtn}`}
      >
        Share
      </button>
    </div>
  );
}
