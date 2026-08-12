import Image from '@/components/ui/AppImage';

import { JourneysExplorer } from '@/components/landing/journeys/JourneysExplorer';
import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import type { DetailPageContent } from '@/types/detail';

import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import styles from './detail-change.module.css';

type ChangeDetailViewProps = {
  content: DetailPageContent;
};

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8 4.5V8l2.5 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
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

export function ChangeDetailView({ content }: ChangeDetailViewProps) {
  const tocItems = content.articleSections ?? [];

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <main id="main-content" className={styles.main}>
        <div className={`ux4g-container-fluid ${styles.container}`}>
          <DetailBreadcrumb content={content} />

          <article>
            <header className={styles.header}>
              {content.tags?.length ? (
                <div className={styles.tags}>
                  {content.tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <h1 className={styles.title}>{content.title}</h1>
              <p className={styles.description}>{content.description}</p>

              <div className={styles.metaRow}>
                <span className={styles.metaAuthor}>
                  {content.author}, {content.location}
                </span>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <CalendarIcon />
                  {content.date}
                </span>
                {content.readTime ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <ClockIcon />
                      {content.readTime}
                    </span>
                  </>
                ) : null}
                {content.views ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <EyeIcon />
                      {content.views}
                    </span>
                  </>
                ) : null}
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <UnlikeIcon size={16} />
                  {content.likes}
                </span>
              </div>

              <DetailShareBar title={content.title} />
            </header>

            <hr className={styles.divider} />

            <div className={styles.contentRow}>
              <div className={styles.articleColumn}>
                <div className={styles.heroImage}>
                  <Image
                    src={content.imageSrc}
                    alt={content.imageAlt}
                    fill
                    priority
                    sizes="(max-width: 1100px) 100vw, 897px"
                    className={styles.heroImageEl}
                  />
                </div>

                <div className={styles.summaryBox} id="article-summary">
                  <div className={styles.summaryInner}>
                    {content.summaryTitle ? (
                      <h2 className={styles.summaryTitle}>{content.summaryTitle}</h2>
                    ) : null}
                    <div className={styles.summaryBody}>
                      {content.body.map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ))}
                    </div>
                  </div>
                </div>

                {content.inlineImagePairs?.map((pair, index) => (
                  <div key={index} className={styles.imagePair}>
                    <div className={styles.pairImage}>
                      <Image
                        src={pair.leftSrc}
                        alt={pair.leftAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, 440px"
                        className={styles.pairImageEl}
                      />
                    </div>
                    <div className={styles.pairImage}>
                      <Image
                        src={pair.rightSrc}
                        alt={pair.rightAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, 440px"
                        className={styles.pairImageEl}
                      />
                    </div>
                  </div>
                ))}

                {content.articleSections?.map((section, index) => (
                  <div key={section.id} className={styles.sectionBox} id={section.id}>
                    <div className={styles.sectionInner}>
                      <h2 className={styles.sectionTitle}>{section.title}</h2>
                      <div className={styles.sectionBody}>
                        {section.paragraphs.map((paragraph, paragraphIndex) => (
                          <p key={paragraphIndex}>{paragraph}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {tocItems.length > 0 ? (
                <aside className={styles.tocColumn} aria-labelledby="article-toc-heading">
                  <div className={styles.tocSticky}>
                    <h2 id="article-toc-heading" className={styles.tocTitle}>
                      IN THIS ARTICLE
                    </h2>
                    <nav aria-label="In this article">
                      <ul className={styles.tocList}>
                        {content.summaryTitle ? (
                          <li>
                            <a href="#article-summary" className={styles.tocLink}>
                              {content.summaryTitle}
                            </a>
                          </li>
                        ) : null}
                        {tocItems.map((section) => (
                          <li key={section.id}>
                            <a href={`#${section.id}`} className={styles.tocLink}>
                              {section.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  </div>
                </aside>
              ) : null}
            </div>
          </article>

          <hr className={styles.bottomDivider} />

          <JourneysExplorer
            embedded
            defaultTab="written"
            sectionId="change-journeys-section"
            heading={{
              titlePrefix: 'Explore all',
              titleHighlight: 'resources',
              subtitle:
                'Explore remarkable stories of young individuals who turned opportunities into achievements and created a positive impact in their communities through MY Bharat.',
            }}
          />
        </div>
      </main>
    </div>
  );
}
