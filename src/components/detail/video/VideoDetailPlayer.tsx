'use client';

import { useEffect, useRef, useState } from 'react';

import Image from '@/components/ui/AppImage';
import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';

import styles from './detail-video.module.css';

type VideoDetailPlayerProps = {
  title: string;
  imageSrc: string;
  imageAlt: string;
  videoSrc?: string;
  duration?: string;
};

function PlayTriangleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseBarsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true">
      <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
    </svg>
  );
}

function parseTotalSeconds(duration?: string): number {
  const digits = duration?.match(/\d+/)?.[0];
  const minutes = digits ? Number(digits) : 15;
  return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 900;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VideoDetailPlayer({
  title,
  imageSrc,
  imageAlt,
  videoSrc,
  duration,
}: VideoDetailPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);

  const trimmedSrc = videoSrc?.trim() ?? '';
  const youtubeId = trimmedSrc ? extractYouTubeVideoId(trimmedSrc) : null;
  const isDirectVideo =
    Boolean(trimmedSrc) &&
    !youtubeId &&
    (/\.(mp4|mov|webm|m4v|ogg)(\?|$)/i.test(trimmedSrc) ||
      trimmedSrc.startsWith('blob:'));

  const totalSeconds = parseTotalSeconds(duration);
  const progressPercent = Math.min(100, (currentSeconds / totalSeconds) * 100);

  useEffect(() => {
    if (youtubeId || isDirectVideo || !playing) return;
    const id = window.setInterval(() => {
      setCurrentSeconds((prev) => (prev + 1 >= totalSeconds ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [youtubeId, isDirectVideo, playing, totalSeconds]);

  async function handleTogglePlay() {
    if (youtubeId) {
      setStarted(true);
      setPlaying(true);
      return;
    }

    const videoEl = videoRef.current;
    if (videoEl && isDirectVideo) {
      setStarted(true);
      if (videoEl.paused) {
        try {
          await videoEl.play();
          setPlaying(true);
        } catch {
          setPlaying(false);
        }
      } else {
        videoEl.pause();
        setPlaying(false);
      }
      return;
    }

    setStarted(true);
    setPlaying((prev) => !prev);
  }

  if (youtubeId && started) {
    return (
      <div className={styles.playerWrap}>
        <iframe
          className={styles.videoFrame}
          src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div
      className={`${styles.playerWrap} ${styles.playerInteractive}`}
      onClick={() => {
        if (isDirectVideo && started) return;
        void handleTogglePlay();
      }}
    >
      {isDirectVideo ? (
        <video
          ref={videoRef}
          className={styles.videoElement}
          controls={started}
          playsInline
          poster={imageSrc}
          preload="metadata"
          aria-label={title}
          onPlay={() => {
            setStarted(true);
            setPlaying(true);
          }}
          onPause={() => setPlaying(false)}
        >
          <source src={trimmedSrc} />
          Your browser does not support the video tag.
        </video>
      ) : (
        <Image
          src={imageSrc}
          alt={imageAlt}
          fill
          priority
          sizes="(max-width: 767px) 100vw, 820px"
          className={styles.videoPoster}
        />
      )}

      {!(isDirectVideo && started) ? (
        <>
          <div className={styles.playerTopBar}>
            <p className={styles.playerOverlayTitle}>{title}</p>
          </div>

          {!playing ? (
            <button
              type="button"
              className={styles.playerCenterBtn}
              aria-label={`Play ${title}`}
              aria-pressed={playing}
              onClick={(event) => {
                event.stopPropagation();
                void handleTogglePlay();
              }}
            >
              <PlayTriangleIcon />
            </button>
          ) : null}

          <div
            className={styles.playerControls}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.playerTrack} aria-hidden="true">
              <div
                className={styles.playerProgress}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className={styles.playerControlsRow}>
              <div className={styles.playerControlsLeft}>
                <button
                  type="button"
                  className={styles.playerControlBtn}
                  aria-label={playing ? `Pause ${title}` : `Play ${title}`}
                  aria-pressed={playing}
                  onClick={() => void handleTogglePlay()}
                >
                  {playing ? <PauseBarsIcon /> : <PlayTriangleIcon />}
                </button>
                <span>
                  {formatClock(currentSeconds)} / {formatClock(totalSeconds)}
                </span>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
