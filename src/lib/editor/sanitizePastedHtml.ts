import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';

const PASTE_KEEP_MARKS = new Set(['bold', 'italic']);

/**
 * Strip pasted HTML colors and font sizes before TipTap parses the clipboard.
 * Bold/italic tags are left intact; headings keep structure for later slice cleanup.
 */
export function sanitizePastedHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const cleanElement = (el: Element) => {
    if (!(el instanceof HTMLElement)) return;

    el.removeAttribute('color');
    el.removeAttribute('bgcolor');
    el.removeAttribute('size');
    el.removeAttribute('face');
    el.removeAttribute('data-text-color');

    const style = el.getAttribute('style');
    if (style) {
      const kept = style
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .filter((decl) => {
          const prop = decl.split(':')[0]?.trim().toLowerCase() ?? '';
          return (
            prop !== 'color' &&
            prop !== 'background' &&
            prop !== 'background-color' &&
            prop !== 'font-size' &&
            prop !== 'font' &&
            prop !== 'font-family' &&
            prop !== 'line-height' &&
            prop !== 'letter-spacing'
          );
        });
      if (kept.length) el.setAttribute('style', kept.join('; '));
      else el.removeAttribute('style');
    }

    if (el.tagName === 'FONT') {
      const parent = el.parentNode;
      if (parent) {
        while (el.firstChild) parent.insertBefore(el.firstChild, el);
        parent.removeChild(el);
      }
      return;
    }

    Array.from(el.children).forEach(cleanElement);
  };

  Array.from(doc.body.children).forEach(cleanElement);
  // Also walk nested after FONT unwrapping created new children edges.
  doc.body.querySelectorAll('*').forEach((node) => {
    if (node instanceof HTMLElement) {
      node.removeAttribute('color');
      node.removeAttribute('bgcolor');
      node.removeAttribute('size');
      node.removeAttribute('face');
      node.removeAttribute('data-text-color');
      const style = node.getAttribute('style');
      if (style) {
        const kept = style
          .split(';')
          .map((part) => part.trim())
          .filter(Boolean)
          .filter((decl) => {
            const prop = decl.split(':')[0]?.trim().toLowerCase() ?? '';
            return (
              prop !== 'color' &&
              prop !== 'background' &&
              prop !== 'background-color' &&
              prop !== 'font-size' &&
              prop !== 'font' &&
              prop !== 'font-family' &&
              prop !== 'line-height' &&
              prop !== 'letter-spacing'
            );
          });
        if (kept.length) node.setAttribute('style', kept.join('; '));
        else node.removeAttribute('style');
      }
    }
  });

  return doc.body.innerHTML;
}

function mapPasteNode(node: PMNode): PMNode | PMNode[] {
  if (node.isText) {
    const marks = node.marks.filter((mark) =>
      PASTE_KEEP_MARKS.has(mark.type.name),
    );
    return node.mark(marks);
  }

  if (node.isLeaf) {
    return node;
  }

  const mappedContent = mapPasteFragment(node.content);

  // Headings imply size — paste as paragraphs; keep bold/italic inside.
  if (node.type.name === 'heading') {
    const paragraph = node.type.schema.nodes.paragraph;
    if (paragraph) {
      return paragraph.create(null, mappedContent);
    }
  }

  try {
    return node.copy(mappedContent);
  } catch {
    return node.type.create(node.attrs, mappedContent, node.marks);
  }
}

function mapPasteFragment(fragment: Fragment): Fragment {
  const nodes: PMNode[] = [];
  fragment.forEach((child) => {
    const mapped = mapPasteNode(child);
    if (Array.isArray(mapped)) nodes.push(...mapped);
    else nodes.push(mapped);
  });
  return Fragment.fromArray(nodes);
}

/**
 * Keep only bold/italic marks on paste; convert headings to paragraphs (no size).
 * Colors/highlights/links/etc. are dropped so pasted text uses the editor default (black).
 */
export function stripPasteFormatting(slice: Slice): Slice {
  return new Slice(
    mapPasteFragment(slice.content),
    slice.openStart,
    slice.openEnd,
  );
}
