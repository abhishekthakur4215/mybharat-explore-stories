import { render } from '@testing-library/react';

const mockLoadIdeaSubmissionWidget = jest.fn();

jest.mock('@/utils/ideaSubmission', () => ({
  loadIdeaSubmissionWidget: () => mockLoadIdeaSubmissionWidget(),
}));

import IdeaSubmissionWidget from './IdeaSubmissionWidget';

describe('IdeaSubmissionWidget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sets data attributes and preloads widget script', () => {
    mockLoadIdeaSubmissionWidget.mockResolvedValueOnce(undefined);
    const { container } = render(<IdeaSubmissionWidget />);

    const box = container.querySelector('.idea-submission-box');
    expect(box).toHaveAttribute('data-activity_type', 'mybharat');
    expect(box).toHaveAttribute('data-activity_id', '0');
    expect(box).toHaveAttribute(
      'data-activity_name',
      'My Bharat Idea Submission',
    );
    expect(mockLoadIdeaSubmissionWidget).toHaveBeenCalledTimes(1);
  });

  it('swallows loader rejection silently', async () => {
    mockLoadIdeaSubmissionWidget.mockRejectedValueOnce(new Error('cdn offline'));
    render(<IdeaSubmissionWidget />);
    await Promise.resolve();
    expect(mockLoadIdeaSubmissionWidget).toHaveBeenCalledTimes(1);
  });
});
