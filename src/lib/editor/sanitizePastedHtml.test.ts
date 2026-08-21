import { Schema } from '@tiptap/pm/model';
import { Slice, Fragment } from '@tiptap/pm/model';

import {
  sanitizePastedHtml,
  stripPasteFormatting,
} from './sanitizePastedHtml';

describe('sanitizePastedHtml', () => {
  it('strips color and font-size styles but keeps bold and italic tags', () => {
    const html =
      '<p style="color: red; font-size: 28px"><strong>Hi</strong> <em>there</em></p>';
    const cleaned = sanitizePastedHtml(html);
    expect(cleaned).not.toMatch(/color\s*:/i);
    expect(cleaned).not.toMatch(/font-size/i);
    expect(cleaned).toMatch(/<strong>/i);
    expect(cleaned).toMatch(/<em>/i);
  });

  it('removes font color attributes', () => {
    const cleaned = sanitizePastedHtml(
      '<p><font color="#ff0000" size="5">Hello</font></p>',
    );
    expect(cleaned).not.toMatch(/color=/i);
    expect(cleaned).not.toMatch(/size=/i);
    expect(cleaned).toContain('Hello');
  });
});

describe('stripPasteFormatting', () => {
  const schema = new Schema({
    nodes: {
      doc: { content: 'block+' },
      paragraph: { content: 'inline*', group: 'block' },
      heading: {
        content: 'inline*',
        group: 'block',
        attrs: { level: { default: 1 } },
      },
      text: { group: 'inline' },
    },
    marks: {
      bold: {},
      italic: {},
      link: { attrs: { href: { default: null } } },
      textStyle: { attrs: { color: { default: null } } },
      highlight: { attrs: { color: { default: null } } },
    },
  });

  it('keeps bold and italic, drops color and link marks', () => {
    const bold = schema.marks.bold.create();
    const italic = schema.marks.italic.create();
    const color = schema.marks.textStyle.create({ color: '#ff0000' });
    const link = schema.marks.link.create({ href: 'https://example.com' });
    const text = schema.text('Hello', [bold, italic, color, link]);
    const para = schema.nodes.paragraph.create(null, text);
    const slice = new Slice(Fragment.from(para), 0, 0);

    const result = stripPasteFormatting(slice);
    const outText = result.content.firstChild?.firstChild;
    expect(outText?.isText).toBe(true);
    const markNames = outText?.marks.map((m) => m.type.name).sort();
    expect(markNames).toEqual(['bold', 'italic']);
  });

  it('converts headings to paragraphs', () => {
    const text = schema.text('Title', [schema.marks.bold.create()]);
    const heading = schema.nodes.heading.create({ level: 1 }, text);
    const slice = new Slice(Fragment.from(heading), 0, 0);

    const result = stripPasteFormatting(slice);
    expect(result.content.firstChild?.type.name).toBe('paragraph');
    expect(result.content.firstChild?.textContent).toBe('Title');
    expect(result.content.firstChild?.firstChild?.marks.map((m) => m.type.name)).toEqual([
      'bold',
    ]);
  });
});
