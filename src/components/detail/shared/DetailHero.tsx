import type { DetailPageContent } from '@/types/detail';

import { DetailHeroChange } from '@/components/detail/change/DetailHeroChange';
import { DetailHeroMoment } from '@/components/detail/moment/DetailHeroMoment';
import { DetailHeroPodcast } from '@/components/detail/podcast/DetailHeroPodcast';
import { DetailHeroStory } from '@/components/detail/story/DetailHeroStory';

type DetailHeroProps = {
  content: DetailPageContent;
};

export function DetailHero({ content }: DetailHeroProps) {
  switch (content.heroMediaType) {
    case 'video':
      return <DetailHeroPodcast content={content} />;
    case 'reel':
      return <DetailHeroMoment content={content} />;
    case 'image':
      if (content.type === 'change') {
        return <DetailHeroChange content={content} />;
      }
      return <DetailHeroStory content={content} />;
    default:
      return <DetailHeroStory content={content} />;
  }
}
