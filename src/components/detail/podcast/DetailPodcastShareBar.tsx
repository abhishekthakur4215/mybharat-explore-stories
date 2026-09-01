import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';

type DetailPodcastShareBarProps = {
  title?: string;
  description?: string;
};

export function DetailPodcastShareBar({
  title,
  description,
}: DetailPodcastShareBarProps) {
  return (
    <DetailShareBar
      shareLabel="Share this Podcast"
      likeLabel="Like this Podcast"
      title={title}
      description={description}
    />
  );
}
