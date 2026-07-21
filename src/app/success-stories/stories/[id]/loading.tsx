import styles from '@/components/detail/shared/detail.module.css';

export default function StoryDetailLoading() {
  return (
    <div className={`${styles.page} ${styles.pageCream}`} aria-busy="true" aria-live="polite">
      <main id="main-content" className={styles.main}>
        <div className={styles.container}>
          <div className={styles.detailSkeletonBreadcrumb} />
          <div className={styles.detailSkeletonHero} />
          <div className={styles.detailSkeletonBlock}>
            <div className={styles.detailSkeletonLineShort} />
            <div className={styles.detailSkeletonLineTitle} />
            <div className={styles.detailSkeletonLine} />
            <div className={styles.detailSkeletonLine} />
            <div className={styles.detailSkeletonLineMedium} />
          </div>
        </div>
      </main>
    </div>
  );
}
