import Link from 'next/link';

import { JourneysExplorer } from '@/components/landing/journeys/JourneysExplorer';

import styles from './page.module.css';

export default function ExploreSuccessStoriesPage() {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/">Success Stories</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">Explore Success Stories</span>
        </nav>

        <JourneysExplorer
          embedded
          lazy
          sectionId="explore-stories"
          defaultPageSize={10}
          heading={{
            titlePrefix: 'Explore',
            titleHighlight: 'Success Stories',
            subtitle:
              'Explore inspiring journeys, achievements, and impact stories through articles.',
            titleClassName: styles.exploreHeading,
            titleHighlightClassName: styles.exploreHeadingHighlight,
          }}
        />
      </div>
    </main>
  );
}
