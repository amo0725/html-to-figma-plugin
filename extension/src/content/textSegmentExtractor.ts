import type { TextSegment } from '../../../shared/types/designNode';

/**
 * Inline element tags that indicate mixed styling
 */
const INLINE_TAGS = new Set([
  'span', 'a', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins',
  'mark', 'small', 'big', 'sub', 'sup', 'code', 'kbd', 'samp', 'var',
  'abbr', 'cite', 'dfn', 'q', 'time', 'data', 'label', 'br',
]);

/**
 * Block-level element tags
 */
const BLOCK_TAGS = new Set([
  'div', 'p', 'section', 'article', 'header', 'footer', 'nav', 'aside',
  'main', 'figure', 'figcaption', 'blockquote', 'pre', 'hr',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'form', 'fieldset', 'legend',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'address', 'details', 'summary',
]);

/**
 * Check if an element has inline children with potentially different styles
 */
export function hasInlineChildren(el: Element): boolean {
  const children = Array.from(el.childNodes);

  for (const child of children) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const childEl = child as Element;
      const tag = childEl.tagName.toLowerCase();

      // Check if it's an inline element
      if (INLINE_TAGS.has(tag)) {
        return true;
      }

      // Check computed display style
      const display = getComputedStyle(childEl).display;
      if (display.includes('inline')) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Check if an element contains only inline content (text nodes + inline elements)
 * This means it can be treated as a single text node with mixed styles
 */
export function isInlineOnlyContent(el: Element): boolean {
  // Must have some text content
  if (!el.textContent?.trim()) {
    return false;
  }

  // Check all element children - they must all be inline
  const children = Array.from(el.children);
  for (const child of children) {
    const tag = child.tagName.toLowerCase();

    // If it's a block-level element, this is not inline-only content
    if (BLOCK_TAGS.has(tag)) {
      return false;
    }

    // Check computed display style
    const display = getComputedStyle(child).display;
    if (display === 'block' || display === 'flex' || display === 'grid' ||
        display === 'table' || display === 'list-item') {
      return false;
    }

    // Recursively check children
    if (!isInlineOnlyContent(child)) {
      // But allow inline elements with text content
      if (!INLINE_TAGS.has(tag) && child.children.length > 0) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Parse dimension value to number (e.g., "16px" -> 16)
 */
function parseDimension(value: string): number {
  const num = parseFloat(value);
  return isNaN(num) ? 0 : num;
}

/**
 * Extract styles from a node for a TextSegment
 */
function extractSegmentStyles(node: Node): TextSegment['styles'] {
  // For text nodes, use parent element's computed style
  const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element);

  if (!el) {
    return {
      fontFamily: 'sans-serif',
      fontSize: 16,
      fontWeight: '400',
      fontStyle: 'normal',
      color: 'rgb(0, 0, 0)',
      textDecoration: 'none',
      letterSpacing: 0,
      lineHeight: 'normal',
      textTransform: 'none',
    };
  }

  const computed = getComputedStyle(el);

  return {
    fontFamily: computed.fontFamily,
    fontSize: parseDimension(computed.fontSize),
    fontWeight: computed.fontWeight,
    fontStyle: computed.fontStyle,
    color: computed.color,
    textDecoration: computed.textDecoration,
    letterSpacing: parseDimension(computed.letterSpacing),
    lineHeight: computed.lineHeight === 'normal' ? 'normal' : parseDimension(computed.lineHeight),
    textTransform: computed.textTransform,
  };
}

/**
 * Recursively collect text segments from an element
 */
function collectSegments(node: Node, segments: TextSegment[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || '';
    if (text.length > 0) {
      // Check if parent is an anchor for href
      const parent = node.parentElement;
      const href = parent?.tagName.toLowerCase() === 'a'
        ? (parent as HTMLAnchorElement).href
        : undefined;

      segments.push({
        text,
        styles: extractSegmentStyles(node),
        href,
      });
    }
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    // Skip script, style, etc.
    if (['script', 'style', 'noscript'].includes(tag)) {
      return;
    }

    // If this is an anchor, we'll capture href for its text children
    // Otherwise just recurse
    for (const child of Array.from(node.childNodes)) {
      collectSegments(child, segments);
    }
  }
}

/**
 * Extract text segments from an element with mixed inline styles
 *
 * For example:
 * <p>normal <strong>bold</strong> normal</p>
 *
 * Returns:
 * [
 *   { text: "normal ", styles: { fontWeight: "400", ... } },
 *   { text: "bold", styles: { fontWeight: "700", ... } },
 *   { text: " normal", styles: { fontWeight: "400", ... } },
 * ]
 */
export function extractTextSegments(el: Element): TextSegment[] {
  const segments: TextSegment[] = [];

  collectSegments(el, segments);

  return segments;
}
