import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import styles from '@/components/detail/shared/detail.module.css';

export default function SuccessStoriesNotFound() {
  return (
    <div className={styles.notFound}>
      <div className={styles.notFoundInner}>
        <h1 className={styles.notFoundTitle}>Story not found</h1>
        <p className={styles.notFoundText}>
          The success story you are looking for does not exist or may have been moved.
        </p>
        <ReturnNavLink
          href={SUCCESS_STORIES_HOME_HREF}
          className="ux4g-btn ux4g-btn-primary ux4g-btn-md"
        >
          Back to Success Stories
        </ReturnNavLink>
      </div>
    </div>
  );
}
