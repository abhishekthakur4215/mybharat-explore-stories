import { createRef } from 'react';
import { render, screen } from '@testing-library/react';

import { SanitizedHtml } from './SanitizedHtml';

describe('SanitizedHtml', () => {
  it('mounts repaired safe markup on the selected element and forwards attributes/ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <SanitizedHtml
        as="article"
        html="<p>Safe <strong>story</strong></p>"
        id="story-body"
        className="story"
        data-testid="story"
        ref={ref}
      />,
    );

    const article = screen.getByTestId('story');
    expect(article.tagName).toBe('ARTICLE');
    expect(article).toHaveAttribute('id', 'story-body');
    expect(article).toHaveClass('story');
    expect(article).toHaveTextContent('Safe story');
    expect(ref.current).toBe(article);
  });

  it('renders nothing for empty HTML', () => {
    const { container } = render(<SanitizedHtml html="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('removes unsafe markup before inserting it into the document', () => {
    render(
      <SanitizedHtml
        html={'<p>Text</p><img src="x" onerror="alert(1)"><script>alert(2)</script>'}
      />,
    );

    expect(screen.getByText('Text')).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('img')).not.toHaveAttribute('onerror');
  });
});
