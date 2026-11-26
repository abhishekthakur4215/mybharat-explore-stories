'use client';

import { useEffect, useRef, useState } from 'react';
import Image from '@/components/ui/AppImage';

import { publicAssetCssUrl } from '@/constants/constants';
import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail-moment.module.css';

type DetailHeroMomentProps = {
  content: DetailPageContent;
};

function parseDurationSeconds(duration?: string): number {
  if (!duration) return 36;
  const match = duration.trim().match(/^(\d+)/);
  return match ? Number(match[1]) : 36;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="34" height="34" aria-hidden="true">
      <path
        d="M7 4.5L18.5 12 7 19.5V4.5z"
        stroke="white"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="white"
        fillOpacity="0.18"
      />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="34" height="34" aria-hidden="true">
      <rect x="5.5" y="4" width="4.5" height="16" rx="1.5" fill="white" fillOpacity="0.92" />
      <rect x="14" y="4" width="4.5" height="16" rx="1.5" fill="white" fillOpacity="0.92" />
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
        <path
          d="M11 5L6 9H2v6h4l5 4V5z"
          stroke="white"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M23 9l-6 6M17 9l6 6" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
      <path
        d="M11 5L6 9H2v6h4l5 4V5z"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 8.5a4.5 4.5 0 010 7M18.5 6a8 8 0 010 12"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DetailHeroMoment({ content }: DetailHeroMomentProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(
    parseDurationSeconds(content.duration),
  );
  const videoSrc = content.videoSrc?.trim() ?? '';
  const youtubeId = videoSrc ? extractYouTubeVideoId(videoSrc) : null;
  const isFileVideo =
    Boolean(videoSrc) &&
    !youtubeId &&
    (content.videoType === 'file' ||
      /\.(mp4|mov|webm|m4v|ogg)(\?|$)/i.test(videoSrc));
  const totalSeconds = Math.max(1, durationSeconds);
  const progress = Math.min(100, (currentSeconds / totalSeconds) * 100);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
  }, [muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    function onTimeUpdate() {
      setCurrentSeconds(Math.floor(video?.currentTime ?? 0));
    }
    function onLoadedMetadata() {
      const next = Math.floor(video?.duration ?? 0);
      if (Number.isFinite(next) && next > 0) setDurationSeconds(next);
    }
    function onPlay() {
      setPlaying(true);
    }
    function onPause() {
      setPlaying(false);
    }

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
    };
  }, [videoSrc]);

  async function togglePlayback() {
    if (youtubeId) return;
    const video = videoRef.current;
    if (video && isFileVideo) {
      if (video.paused) {
        try {
          await video.play();
        } catch {
          setPlaying(false);
        }
      } else {
        video.pause();
      }
      return;
    }
    setPlaying((prev) => !prev);
  }

  return (
    <div className={styles.reelColumn}>
      <div className={styles.cardBorderWrap}>
        <div className={styles.reelPlayer}>
          <div
            className={styles.reelMedia}
            style={
              content.imageSrc
                ? { backgroundImage: publicAssetCssUrl(content.imageSrc) }
                : undefined
            }
          >
            {youtubeId ? (
              <iframe
                className={styles.reelImage}
                src={`https://www.youtube.com/embed/${youtubeId}?rel=0`}
                title={content.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                style={{ border: 0, width: '100%', height: '100%' }}
              />
            ) : isFileVideo ? (
              <video
                ref={videoRef}
                className={styles.reelImage}
                src={videoSrc}
                playsInline
                preload="metadata"
                poster={content.imageSrc || undefined}
                muted={muted}
                aria-label={content.imageAlt || content.title}
              />
            ) : content.imageSrc ? (
              <Image
                src={content.imageSrc}
                alt={content.imageAlt}
                fill
                priority
                sizes="(max-width: 768px) 90vw, 420px"
                className={styles.reelImage}
              />
            ) : null}
          </div>
          {!youtubeId ? (
            <div className={styles.reelOverlay} aria-hidden="true" />
          ) : null}

          <div className={styles.reelTop}>
            <span className={styles.reelTopSpacer} aria-hidden="true" />
            {!youtubeId ? (
              <button
                type="button"
                className={styles.muteBtn}
                aria-label={muted ? 'Unmute video' : 'Mute video'}
                aria-pressed={muted}
                onClick={() => setMuted((prev) => !prev)}
              >
                <VolumeIcon muted={muted} />
              </button>
            ) : null}
          </div>

          {!youtubeId ? (
            <div className={styles.reelCenter}>
              <button
                type="button"
                className={styles.playBtn}
                aria-label={
                  playing ? `Pause ${content.title}` : `Play ${content.title}`
                }
                aria-pressed={playing}
                onClick={() => {
                  void togglePlayback();
                }}
              >
                {playing ? <PauseIcon /> : <PlayIcon />}
              </button>
            </div>
          ) : null}

          {!youtubeId ? (
            <div className={styles.reelProgress}>
              <div className={styles.progressTrack} aria-hidden="true">
                <div
                  className={styles.progressFill}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className={styles.progressTime}>
                {formatTime(currentSeconds)} / {formatTime(totalSeconds)}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
