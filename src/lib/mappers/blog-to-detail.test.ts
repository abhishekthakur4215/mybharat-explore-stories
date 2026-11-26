import { sampleBlogItem } from '@/fixtures/blog';
import {
  coalesceDetailBodyBlocks,
  filterEmptyDetailBodyBlocks,
  htmlToBodyBlocks,
  htmlToParagraphs,
  mapBlogItemToDetailContent,
  mergeAdjacentLists,
  omitLeadingDuplicateDescription,
} from '@/lib/mappers/blog-to-detail';

describe('blog-to-detail html helpers', () => {
  it('normalizes paragraph html into text chunks', () => {
    const paragraphs = htmlToParagraphs('<p>One</p><br/><p>Two</p>');
    expect(paragraphs.join(' ')).toMatch(/One/);
    expect(paragraphs.join(' ')).toMatch(/Two/);
  });

  it('keeps unordered lists as a single block', () => {
    const html =
      '<ul><li><p>One</p></li><li><p>Two</p></li><li><p>Three</p></li></ul>';
    const paragraphs = htmlToParagraphs(html);
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]).toContain('<ul>');
    expect(paragraphs[0]).toContain('</ul>');
    expect(paragraphs[0]).toContain('One');
    expect(paragraphs[0]).toContain('Three');
  });

  it('merges adjacent single-item lists into one list block', () => {
    expect(
      mergeAdjacentLists(
        '<ul><li><p>A</p></li></ul><ul><li><p>B</p></li></ul><ul><li><p>C</p></li></ul>',
      ),
    ).toBe('<ul><li><p>A</p></li><li><p>B</p></li><li><p>C</p></li></ul>');

    const blocks = htmlToBodyBlocks(
      '<ul><li><p>A</p></li></ul><ul><li><p>B</p></li></ul>',
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({
      type: 'paragraph',
      text: '<ul><li><p>A</p></li><li><p>B</p></li></ul>',
    });

    expect(
      coalesceDetailBodyBlocks([
        { type: 'paragraph', text: '<ul><li><p>A</p></li></ul>' },
        { type: 'paragraph', text: '<ul><li><p>B</p></li></ul>' },
      ]),
    ).toEqual([
      {
        type: 'paragraph',
        text: '<ul><li><p>A</p></li><li><p>B</p></li></ul>',
      },
    ]);
  });

  it('keeps ordered lists as a single block', () => {
    const html = '<ol><li><p>First</p></li><li><p>Second</p></li></ol>';
    const paragraphs = htmlToParagraphs(html);
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]).toMatch(/^<ol[\s\S]*<\/ol>$/);
  });

  it('splits headings into separate blocks while preserving tags', () => {
    const paragraphs = htmlToParagraphs(
      '<h1>Title</h1><h2>Subtitle</h2><p>Body</p>',
    );
    expect(paragraphs.some((p) => p.includes('<h1>Title</h1>'))).toBe(true);
    expect(paragraphs.some((p) => p.includes('<h2>Subtitle</h2>'))).toBe(true);
    expect(paragraphs.some((p) => p.includes('Body'))).toBe(true);
  });

  it('builds mixed paragraph and image blocks', () => {
    const blocks = htmlToBodyBlocks(
      '<p>Hello</p><img src="/img.jpg" alt="pic" /><p>World</p>',
    );
    expect(blocks[0]).toEqual({ type: 'paragraph', text: '<p>Hello</p>' });
    expect(blocks[1]).toMatchObject({ type: 'image', alt: 'pic' });
    expect(blocks[2]).toEqual({ type: 'paragraph', text: '<p>World</p>' });
  });

  it('returns empty for blank html', () => {
    expect(htmlToBodyBlocks('   ')).toEqual([]);
  });

  it('drops empty paragraphs and leading duplicate teasers', () => {
    expect(
      filterEmptyDetailBodyBlocks([
        { type: 'paragraph', text: '<p></p>' },
        { type: 'paragraph', text: '<p>&nbsp;</p>' },
        { type: 'paragraph', text: 'Kept' },
      ]),
    ).toEqual([{ type: 'paragraph', text: 'Kept' }]);

    expect(
      omitLeadingDuplicateDescription(
        [
          { type: 'paragraph', text: '<p>Same teaser</p>' },
          { type: 'paragraph', text: '<p>More story</p>' },
        ],
        'Same teaser',
      ),
    ).toEqual([{ type: 'paragraph', text: '<p>More story</p>' }]);
  });
});

describe('blog-to-detail location', () => {
  it('keeps the full description without ellipsis truncation', () => {
    const longIntro = 'How India '.repeat(40).trim();
    const content = mapBlogItemToDetailContent(
      {
        ...sampleBlogItem,
        blog_description: `<p>${longIntro}</p>`,
      },
      [],
    );
    expect(content.description).toBe(longIntro);
    expect(content.description).not.toMatch(/…|\.\.\.$/);
  });

  it('does not invent About This Story body when blog_description is empty', () => {
    const content = mapBlogItemToDetailContent(
      {
        ...sampleBlogItem,
        blog_title: 'Only a title',
        blog_description: '',
      },
      [],
    );
    expect(content.description).toBe('');
    expect(content.bodyBlocks).toEqual([]);
    expect(content.body).toEqual([]);
  });

  it('maps CDN state and district onto detail location', () => {
    const content = mapBlogItemToDetailContent(
      {
        ...sampleBlogItem,
        author_address: '',
        author_state: '',
        author_city: '',
        state: 'UTTAR PRADESH',
        district: 'LUCKNOW',
      },
      [],
    );
    expect(content.location).toBe('Lucknow, Uttar Pradesh');
  });

  it('enables WP blog engagement on detail content', () => {
    const content = mapBlogItemToDetailContent(sampleBlogItem, []);
    expect(content).toMatchObject({
      enableBlogEngagement: true,
      engagementBlogId: String(sampleBlogItem.blog_id),
    });
    expect(content.enableArticleEngagement).toBeUndefined();
  });
});
