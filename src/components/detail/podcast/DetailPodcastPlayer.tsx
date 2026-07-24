'use client';

import Image from '@/components/ui/AppImage';

import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail-podcast.module.css';

type DetailPodcastPlayerProps = {
  content: DetailPageContent;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="32" height="32" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export function DetailPodcastPlayer({ content }: DetailPodcastPlayerProps) {
  const videoSrc = content.videoSrc?.trim() ?? '';
  const youtubeId = videoSrc ? extractYouTubeVideoId(videoSrc) : null;
  const posterYoutubeId =
    !youtubeId && !videoSrc
      ? extractYouTubeVideoId(content.imageSrc)
      : null;
  const embedId = youtubeId ?? posterYoutubeId;

  if (embedId) {
    return (
      <div className={styles.videoPlayer}>
        <iframe
          className={styles.videoFrame}
          src={`https://www.youtube.com/embed/${embedId}?rel=0`}
          title={content.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  if (videoSrc && (content.videoType === 'file' || /\.(mp4|webm|ogg)(\?|$)/i.test(videoSrc))) {
    return (
      <div className={styles.videoPlayer}>
        <video
          className={styles.videoElement}
          controls
          playsInline
          poster={content.imageSrc}
          preload="metadata"
        >
          <source src={videoSrc} />
          Your browser does not support the video tag.
        </video>
      </div>
    );
  }

  if (videoSrc) {
    return (
      <div className={styles.videoPlayer}>
        <Image
          src={content.imageSrc}
          alt={content.imageAlt}
          fill
          priority
          sizes="(max-width: 1100px) 100vw, 834px"
          className={styles.videoImage}
        />
        <div className={styles.videoOverlay} aria-hidden="true" />
        <a
          className={styles.videoPlayBtn}
          href={videoSrc}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open video for ${content.title}`}
        >
          <PlayIcon />
        </a>
      </div>
    );
  }

  return (
    <div className={styles.videoPlayer}>
      <Image
        src={content.imageSrc}
        alt={content.imageAlt}
        fill
        priority
        sizes="(max-width: 1100px) 100vw, 834px"
        className={styles.videoImage}
      />
    </div>
  );
}
