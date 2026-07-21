import {
  htmlToBodyBlocks,
  htmlToParagraphs,
} from '@/lib/mappers/blog-to-detail';

describe('blog-to-detail html helpers', () => {
  it('normalizes paragraph html into text chunks', () => {
    const paragraphs = htmlToParagraphs('<p>One</p><br/><p>Two</p>');
    expect(paragraphs.join(' ')).toMatch(/One/);
    expect(paragraphs.join(' ')).toMatch(/Two/);
  });

  it('builds mixed paragraph and image blocks', () => {
    const blocks = htmlToBodyBlocks(
      '<p>Hello</p><img src="/img.jpg" alt="pic" /><p>World</p>',
    );
    expect(blocks[0]).toEqual({ type: 'paragraph', text: 'Hello' });
    expect(blocks[1]).toMatchObject({ type: 'image', alt: 'pic' });
    expect(blocks[2]).toEqual({ type: 'paragraph', text: 'World' });
  });

  it('returns empty for blank html', () => {
    expect(htmlToBodyBlocks('   ')).toEqual([]);
  });
});
