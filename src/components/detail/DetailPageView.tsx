import type { DetailPageContent } from '@/types/detail';

import { ChangeDetailView } from '@/components/detail/change/ChangeDetailView';
import { MomentDetailView } from '@/components/detail/moment/MomentDetailView';
import { PodcastDetailView } from '@/components/detail/podcast/PodcastDetailView';
import { StoryDetailView } from '@/components/detail/story/StoryDetailView';

type DetailPageViewProps = {
  content: DetailPageContent;
  /** When true, story detail hides breadcrumb/share and tightens padding (moderation review). */
  embedded?: boolean;
};

export function DetailPageView({ content, embedded }: DetailPageViewProps) {
  if (content.type === 'moment') {
    return <MomentDetailView content={content} />;
  }

  if (content.type === 'podcast') {
    return <PodcastDetailView content={content} embedded={embedded} />;
  }

  if (content.type === 'change') {
    return <ChangeDetailView content={content} />;
  }

  return <StoryDetailView content={content} embedded={embedded} />;
}
