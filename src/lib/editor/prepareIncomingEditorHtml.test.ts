import {
  prepareIncomingEditorHtml,
  stripHtmlImages,
  toTruncatedParagraph,
} from './prepareIncomingEditorHtml';

describe('prepareIncomingEditorHtml', () => {
  it('strips img tags when images are not allowed', () => {
    expect(
      stripHtmlImages('<p>Hello<img src="https://cdn.test/x.jpg" alt="x" /></p>'),
    ).toBe('<p>Hello</p>');
    expect(
      prepareIncomingEditorHtml(
        '<p>Hello<img src="https://cdn.test/x.jpg" /></p>',
        { allowImages: false },
      ),
    ).toBe('<p>Hello</p>');
  });

  it('truncates over-limit HTML to a single paragraph', () => {
    const overLimit = 'A'.repeat(1200);
    const prepared = prepareIncomingEditorHtml(`<p>${overLimit}</p>`, {
      maxLength: 1000,
    });
    expect(prepared).toBe(toTruncatedParagraph(overLimit, 1000));
    expect(prepared).toContain('A'.repeat(1000));
    expect(prepared).not.toContain('A'.repeat(1001));
  });

  it('keeps HTML that is already within maxLength', () => {
    expect(
      prepareIncomingEditorHtml('<p>About the episode</p>', { maxLength: 1000 }),
    ).toBe('<p>About the episode</p>');
  });
});
