/**
 * @jest-environment jsdom
 */
import { extractTextSegments, hasInlineChildren, isInlineOnlyContent } from './textSegmentExtractor';

describe('textSegmentExtractor', () => {
  describe('hasInlineChildren', () => {
    it('should return true for element with inline children', () => {
      document.body.innerHTML = '<p>normal <strong>bold</strong> normal</p>';
      const p = document.querySelector('p')!;
      expect(hasInlineChildren(p)).toBe(true);
    });

    it('should return false for element with only text', () => {
      document.body.innerHTML = '<p>just text</p>';
      const p = document.querySelector('p')!;
      expect(hasInlineChildren(p)).toBe(false);
    });

    it('should return false for element with block children', () => {
      document.body.innerHTML = '<div><div>nested</div></div>';
      const div = document.querySelector('div')!;
      expect(hasInlineChildren(div)).toBe(false);
    });

    it('should return true for element with span children', () => {
      document.body.innerHTML = '<p><span>span1</span> <span>span2</span></p>';
      const p = document.querySelector('p')!;
      expect(hasInlineChildren(p)).toBe(true);
    });
  });

  describe('isInlineOnlyContent', () => {
    it('should return true for element with text and inline children', () => {
      document.body.innerHTML = '<p>normal <strong>bold</strong> normal</p>';
      const p = document.querySelector('p')!;
      expect(isInlineOnlyContent(p)).toBe(true);
    });

    it('should return true for pure text element', () => {
      document.body.innerHTML = '<p>just text</p>';
      const p = document.querySelector('p')!;
      expect(isInlineOnlyContent(p)).toBe(true);
    });

    it('should return false for element with block children', () => {
      document.body.innerHTML = '<div><div>nested block</div></div>';
      const div = document.querySelector('div')!;
      expect(isInlineOnlyContent(div)).toBe(false);
    });

    it('should return false for empty element', () => {
      document.body.innerHTML = '<p></p>';
      const p = document.querySelector('p')!;
      expect(isInlineOnlyContent(p)).toBe(false);
    });

    it('should return true for multiple inline children', () => {
      document.body.innerHTML = '<p><span>a</span><strong>b</strong><em>c</em></p>';
      const p = document.querySelector('p')!;
      expect(isInlineOnlyContent(p)).toBe(true);
    });

    it('should return true for nested inline elements', () => {
      document.body.innerHTML = '<p><strong><em>bold italic</em></strong></p>';
      const p = document.querySelector('p')!;
      expect(isInlineOnlyContent(p)).toBe(true);
    });
  });

  describe('extractTextSegments', () => {
    it('should extract segments from mixed style text', () => {
      document.body.innerHTML = '<p>normal <strong>bold</strong> normal</p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments).toHaveLength(3);
      expect(segments[0].text).toBe('normal ');
      expect(segments[1].text).toBe('bold');
      expect(segments[2].text).toBe(' normal');
    });

    it('should capture font weight for bold text with inline style', () => {
      // Use inline styles since JSDOM doesn't apply default UA styles
      document.body.innerHTML = '<p><span style="font-weight: 400">normal</span><span style="font-weight: 700">bold</span></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments).toHaveLength(2);
      expect(segments[0].text).toBe('normal');
      expect(segments[0].styles.fontWeight).toBe('400');
      expect(segments[1].text).toBe('bold');
      expect(segments[1].styles.fontWeight).toBe('700');
    });

    it('should capture font style for italic text with inline style', () => {
      document.body.innerHTML = '<p><span style="font-style: normal">normal</span> <span style="font-style: italic">italic</span></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments[0].styles.fontStyle).toBe('normal');
      expect(segments[2].styles.fontStyle).toBe('italic');
    });

    it('should capture text color from span with style', () => {
      document.body.innerHTML = '<p>black <span style="color: rgb(255, 0, 0);">red</span></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments).toHaveLength(2);
      expect(segments[1].styles.color).toContain('255');
    });

    it('should capture href from anchor tags', () => {
      document.body.innerHTML = '<p>text <a href="https://example.com/">link</a></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      // JSDOM normalizes URLs with trailing slash
      expect(segments[1].href).toBe('https://example.com/');
    });

    it('should handle nested inline elements', () => {
      // Nested spans: outer has bold, inner has italic
      document.body.innerHTML = '<p>normal <span style="font-weight: 700; font-style: italic">bold italic</span></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments).toHaveLength(2);
      expect(segments[1].text).toBe('bold italic');
      expect(segments[1].styles.fontWeight).toBe('700');
      expect(segments[1].styles.fontStyle).toBe('italic');
    });

    it('should return empty array for element without text', () => {
      document.body.innerHTML = '<p></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments).toHaveLength(0);
    });

    it('should handle text decoration with inline styles', () => {
      document.body.innerHTML = `
        <p>
          <span style="text-decoration: none">normal</span>
          <span style="text-decoration: underline">underline</span>
          <span style="text-decoration: line-through">strikethrough</span>
        </p>`;
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      // Filter out whitespace-only segments
      const nonEmptySegments = segments.filter(s => s.text.trim().length > 0);

      expect(nonEmptySegments[0].styles.textDecoration).toContain('none');
      expect(nonEmptySegments[1].styles.textDecoration).toContain('underline');
      expect(nonEmptySegments[2].styles.textDecoration).toContain('line-through');
    });

    it('should capture font size differences', () => {
      document.body.innerHTML = `
        <p>
          <span style="font-size: 16px">normal</span>
          <span style="font-size: 12px">small</span>
          <span style="font-size: 20px">big</span>
        </p>`;
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      const nonEmptySegments = segments.filter(s => s.text.trim().length > 0);

      expect(nonEmptySegments[0].styles.fontSize).toBe(16);
      expect(nonEmptySegments[1].styles.fontSize).toBe(12);
      expect(nonEmptySegments[2].styles.fontSize).toBe(20);
    });

    it('should preserve whitespace in text segments', () => {
      document.body.innerHTML = '<p>hello <strong>world</strong></p>';
      const p = document.querySelector('p')!;

      const segments = extractTextSegments(p);

      expect(segments[0].text).toBe('hello ');
      expect(segments[1].text).toBe('world');
    });
  });
});
