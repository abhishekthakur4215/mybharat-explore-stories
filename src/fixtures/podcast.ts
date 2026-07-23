import type { PodcastApiItem } from '@/types/podcast';

export const samplePodcastItem: PodcastApiItem = {
  id: 'pod-1',
  podcast_id: 201,
  title: 'Bridging Cultures Through Art',
  slug: 'bridging-cultures',
  description: 'An episode about community art.',
  thumbnail: '/images/podcast.jpg',
  video_link: 'https://www.youtube.com/watch?v=abc123',
  duration: '32:10',
  interviewer_name: 'Luis Martinez',
  status: 'published',
  publish_date: '2026-07-15',
};
