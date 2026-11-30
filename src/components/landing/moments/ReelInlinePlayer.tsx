'use client';

import { useEffect, useRef, type RefObject } from 'react';

import { extractYouTubeVideoId } from '@/lib/mappers/podcast-to-ui';

import styles from './moments.module.css';

type ReelInlinePlayerProps = {
  src: string;
  title: string;
  playing: boolean;
  /** Called with `false` when the video is paused (by itself) or ends. */
  onStopped: () => void;
  /** Called every time the video starts playing (first play and each resume). */
  onStarted?: () => void;
};

/** YouTube iframe player states (postMessage API). */
const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;

function youtubeCommand(frame: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func, args }),
    '*',
  );
}

/** Ask a YouTube embed (`enablejsapi=1`) to send its state changes. Call on iframe load. */
export function listenToYouTubeEmbed(frame: HTMLIFrameElement | null, youtubeId: string) {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'listening', id: youtubeId, channel: 'widget' }),
    '*',
  );
  youtubeCommand(frame, 'addEventListener', ['onStateChange']);
}

/**
 * Reports a YouTube embed's play state: `onStarted` each time it starts
 * playing, `onStopped` when it pauses or ends.
 */
export function useYouTubePlayState(
  frameRef: RefObject<HTMLIFrameElement | null>,
  youtubeId: string | null,
  handlers: { onStarted?: () => void; onStopped?: () => void },
) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!youtubeId) return;
    let lastState: unknown;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      const state =
        data?.event === 'onStateChange'
          ? data.info
          : data?.event === 'infoDelivery'
            ? (data.info as { playerState?: number } | undefined)?.playerState
            : undefined;
      if (state === undefined || state === lastState) return;
      lastState = state;
      if (state === YT_PLAYING) handlersRef.current.onStarted?.();
      if (state === YT_ENDED || state === YT_PAUSED) handlersRef.current.onStopped?.();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [frameRef, youtubeId]);
}

export function ReelInlinePlayer({
  src,
  title,
  playing,
  onStopped,
  onStarted,
}: ReelInlinePlayerProps) {
  const youtubeId = extractYouTubeVideoId(src);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onStoppedRef = useRef(onStopped);
  const onStartedRef = useRef(onStarted);

  useEffect(() => {
    onStoppedRef.current = onStopped;
    onStartedRef.current = onStarted;
  }, [onStopped, onStarted]);

  useYouTubePlayState(frameRef, youtubeId, {
    onStarted: () => onStartedRef.current?.(),
    onStopped: () => onStoppedRef.current(),
  });

  // Uploaded file: play / pause the <video>.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing) {
      void video.play()?.catch(() => onStoppedRef.current());
    } else {
      video.pause();
    }
  }, [playing]);

  // YouTube: play / pause through the iframe API.
  useEffect(() => {
    if (!youtubeId) return;
    youtubeCommand(frameRef.current, playing ? 'playVideo' : 'pauseVideo');
  }, [playing, youtubeId]);

  const onFrameLoad = () => {
    if (youtubeId) listenToYouTubeEmbed(frameRef.current, youtubeId);
  };

  return (
    <div className={styles.inlinePlayer}>
      {youtubeId ? (
        <iframe
          ref={frameRef}
          src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&enablejsapi=1&playsinline=1&controls=0&rel=0&modestbranding=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture"
          onLoad={onFrameLoad}
        />
      ) : (
        <video
          ref={videoRef}
          src={src}
          title={title}
          playsInline
          onPlay={() => onStartedRef.current?.()}
          onPause={() => onStoppedRef.current()}
          onEnded={() => onStoppedRef.current()}
        />
      )}
    </div>
  );
}
