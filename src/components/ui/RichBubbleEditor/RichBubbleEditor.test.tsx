import { render, screen } from '@testing-library/react';
import { RichBubbleEditor } from './RichBubbleEditor';

describe('RichBubbleEditor', () => {
  it('renders editor with placeholder', () => {
    const handleChange = jest.fn();
    render(
      <RichBubbleEditor
        value=""
        onChange={handleChange}
        placeholder="Write short description..."
      />
    );
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
});
