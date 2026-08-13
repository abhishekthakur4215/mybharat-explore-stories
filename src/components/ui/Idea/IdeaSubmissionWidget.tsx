'use client';

import { useEffect } from 'react';

import { YUVA_API_BASE_URL } from '@/constants/constants';
import { loadIdeaSubmissionWidget } from '@/utils/ideaSubmission';

/**
 * Mount for the shared CDN idea-box widget.
 * idea-box.js calls createRoot() on this node and renders the modal here.
 * Do not clip/hide it — overflow:hidden would swallow the popup.
 */
export default function IdeaSubmissionWidget() {
  useEffect(() => {
    loadIdeaSubmissionWidget().catch((error: Error) => {
      console.error(error.message);
    });
  }, []);

  return (
    <div
      className="idea-submission-box"
      data-activity_type="mybharat"
      data-activity_id="0"
      data-activity_name="My Bharat Idea Submission"
      data-activity_url={YUVA_API_BASE_URL}
    />
  );
}
