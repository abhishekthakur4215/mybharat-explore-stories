import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailBodyProps = {
  content: DetailPageContent;
};

export function DetailBody({ content }: DetailBodyProps) {
  return (
    <div className={styles.body}>
      {content.body.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}
