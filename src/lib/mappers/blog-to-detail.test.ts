import { sampleBlogItem } from '@/fixtures/blog';
import {
  htmlToBodyBlocks,
  htmlToParagraphs,
  mapBlogItemToDetailContent,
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
