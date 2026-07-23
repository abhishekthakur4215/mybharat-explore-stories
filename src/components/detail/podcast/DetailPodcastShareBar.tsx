import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';

type DetailPodcastShareBarProps = {
  title?: string;
};

export function DetailPodcastShareBar({ title }: DetailPodcastShareBarProps) {
  return (
    <DetailShareBar
      shareLabel="Share this Podcast"
      likeLabel="Like this Podcast"
      title={title}
    />
  );
}
