import { parseTextShadow } from './textShadowParser';

describe('parseTextShadow', () => {
  describe('valid text-shadow values', () => {
    it('should parse basic text-shadow with offset and blur', () => {
      const result = parseTextShadow('2px 4px 3px rgba(0, 0, 0, 0.5)');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(2);
      expect(result!.offsetY).toBe(4);
      expect(result!.blur).toBe(3);
      expect(result!.color).toBe('rgba(0, 0, 0, 0.5)');
    });

    it('should parse text-shadow without blur (defaults to 0)', () => {
      const result = parseTextShadow('1px 2px #ff0000');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(1);
      expect(result!.offsetY).toBe(2);
      expect(result!.blur).toBe(0);
      expect(result!.color).toBe('#ff0000');
    });

    it('should parse text-shadow with color first', () => {
      const result = parseTextShadow('red 2px 3px 4px');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(2);
      expect(result!.offsetY).toBe(3);
      expect(result!.blur).toBe(4);
      expect(result!.color).toBe('red');
    });

    it('should parse text-shadow with rgb color', () => {
      const result = parseTextShadow('3px 3px 2px rgb(255, 0, 0)');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(3);
      expect(result!.offsetY).toBe(3);
      expect(result!.blur).toBe(2);
      expect(result!.color).toBe('rgb(255, 0, 0)');
    });

    it('should parse text-shadow with negative offsets', () => {
      const result = parseTextShadow('-2px -3px 4px black');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(-2);
      expect(result!.offsetY).toBe(-3);
      expect(result!.blur).toBe(4);
      expect(result!.color).toBe('black');
    });

    it('should parse text-shadow with decimal values', () => {
      const result = parseTextShadow('1.5px 2.5px 0.5px #333');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(1.5);
      expect(result!.offsetY).toBe(2.5);
      expect(result!.blur).toBe(0.5);
      expect(result!.color).toBe('#333');
    });

    it('should parse text-shadow with hex color at end', () => {
      const result = parseTextShadow('0 0 10px #00ff00');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(0);
      expect(result!.offsetY).toBe(0);
      expect(result!.blur).toBe(10);
      expect(result!.color).toBe('#00ff00');
    });

    it('should handle multiple shadows (return first one)', () => {
      const result = parseTextShadow('1px 1px 2px red, 0 0 5px blue');

      expect(result).not.toBeNull();
      expect(result!.offsetX).toBe(1);
      expect(result!.offsetY).toBe(1);
      expect(result!.blur).toBe(2);
      expect(result!.color).toBe('red');
    });
  });

  describe('invalid or no text-shadow', () => {
    it('should return null for "none"', () => {
      expect(parseTextShadow('none')).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(parseTextShadow('')).toBeNull();
    });

    it('should return null for null input', () => {
      expect(parseTextShadow(null)).toBeNull();
    });

    it('should return null for undefined input', () => {
      expect(parseTextShadow(undefined as unknown as string)).toBeNull();
    });

    it('should return null for invalid format', () => {
      expect(parseTextShadow('invalid')).toBeNull();
    });
  });
});
