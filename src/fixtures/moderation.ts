import type { ModerationSubmissionRow } from '@/types/moderation';

export const samplePendingRow: ModerationSubmissionRow = {
  id: 'written-101',
  title: 'Learning Today, Leading Tomorrow',
  contentType: 'written',
  typeLabel: 'Written Story',
  submittedBy: 'Sneha Verma',
  userType: 'Youth',
  state: 'DELHI',
  district: 'New Delhi',
  dateLabel: '15 Jul 2026',
  dateIso: '2026-07-15',
  queue: 'pending',
  reviewHref: '/review-submission/written/101',
  sourceId: '101',
};

export const sampleApprovedRow: ModerationSubmissionRow = {
  ...samplePendingRow,
  id: 'written-102',
  queue: 'approved',
  published: true,
  reviewHref: '/review-submission/written/102',
  sourceId: '102',
};
