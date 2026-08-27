'use client';

import { useEffect, useRef } from 'react';

import { YUVA_API_BASE_URL } from '@/constants/constants';
import { loadIdeaSubmissionWidget } from '@/utils/ideaSubmission';

/**
 * Hidden mount for the shared CDN idea-box widget.
 * The form is a popup: it only shows after Header/Footer calls open().
 */
export default function IdeaSubmissionWidget() {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (box) {
      box.setAttribute('data-activity_type', 'mybharat');
      box.setAttribute('data-activity_id', '0');
      box.setAttribute('data-activity_name', 'My Bharat Idea Submission');
      box.setAttribute('data-activity_url', YUVA_API_BASE_URL);
    }
    loadIdeaSubmissionWidget().catch(() => {
      // Non-blocking background widget preload
    });
  }, []);

  return (
    <div
      ref={boxRef}
      className="idea-submission-box"
      data-activity_type="mybharat"
      data-activity_id="0"
      data-activity_name="My Bharat Idea Submission"
      data-activity_url={YUVA_API_BASE_URL}
      suppressHydrationWarning
    />
  );
}
