'use client';

import { useEffect, useState } from 'react';

import {
  fetchPodcastNonces,
  incrementPodcastViews,
  loadPodcastComments,
  parseCommentItemsFromHtml,
  submitPodcastComment,
} from '@/lib/api/podcast-engagement';
import { readAuthToken } from '@/lib/auth-token';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail-podcast.module.css';

type DetailPodcastEngagementProps = {
  content: DetailPageContent;
};

export function DetailPodcastEngagement({
  content,
}: DetailPodcastEngagementProps) {
  const [comments, setComments] = useState<string[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentNonce, setCommentNonce] = useState('');
  const [viewNonce, setViewNonce] = useState('');
  const [loadingComments, setLoadingComments] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const postId = content.engagementPostId;
  const canEngage = content.enablePodcastEngagement && postId;

  useEffect(() => {
    if (!canEngage) {
      setLoadingComments(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const nonces = await fetchPodcastNonces(content.id, postId);
        if (cancelled) return;
        setCommentNonce(nonces.commentNonce ?? '');
        setViewNonce(nonces.viewNonce ?? '');

        if (nonces.viewNonce) {
          void incrementPodcastViews({
            postSlug: content.id,
            nonce: nonces.viewNonce,
          });
        }

        const html = await loadPodcastComments({ postId });
        if (!cancelled) {
          setComments(parseCommentItemsFromHtml(html));
        }
      } catch (loadError) {
        if (!cancelled) {
          console.warn('[podcasts] Comments failed:', loadError);
        }
      } finally {
        if (!cancelled) setLoadingComments(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canEngage, content.id, postId]);

  async function onSubmitComment(event: React.FormEvent) {
    event.preventDefault();
    if (!canEngage || !commentNonce || !commentText.trim()) return;

    if (!readAuthToken()) {
      setError('Sign in to post a comment.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await submitPodcastComment({
        postId,
        comment: commentText,
        nonce: commentNonce,
      });
      const html = await loadPodcastComments({ postId });
      setComments(parseCommentItemsFromHtml(html));
      setCommentText('');
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Failed to post comment.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!canEngage) return null;

  return (
    <section className={styles.commentsSection} aria-labelledby="podcast-comments-heading">
      <h2
        id="podcast-comments-heading"
        className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.commentsTitle}`}
      >
        Comments
      </h2>

      {loadingComments ? (
        <p className="ux4g-text ux4g-fs-14">Loading comments…</p>
      ) : comments.length ? (
        <ul className={styles.commentsList}>
          {comments.map((comment, index) => (
            <li key={`${index}-${comment.slice(0, 24)}`} className={styles.commentItem}>
              {comment}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ux4g-text ux4g-fs-14">No comments yet.</p>
      )}

      <form className={styles.commentForm} onSubmit={onSubmitComment}>
        <label htmlFor="podcast-comment-input" className="ux4g-sr-only">
          Add a comment
        </label>
        <textarea
          id="podcast-comment-input"
          className={styles.commentInput}
          value={commentText}
          maxLength={200}
          rows={3}
          placeholder="Write a comment (max 200 characters)"
          onChange={(event) => setCommentText(event.target.value)}
        />
        {error ? (
          <p className={styles.commentError} role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="ux4g-btn ux4g-btn-primary"
          disabled={submitting || !commentText.trim() || !commentNonce}
        >
          {submitting ? 'Posting…' : 'Post comment'}
        </button>
      </form>
    </section>
  );
}
