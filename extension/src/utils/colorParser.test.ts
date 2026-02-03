import { parseColor, colorToRgba, isTransparent } from './colorParser';

describe('colorParser', () => {
  describe('parseColor', () => {
    it('should parse rgb() format', () => {
      const result = parseColor('rgb(255, 128, 64)');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 1 });
    });

    it('should parse rgba() format', () => {
      const result = parseColor('rgba(255, 128, 64, 0.5)');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 0.5 });
    });

    it('should parse rgba() with spaces variations', () => {
      const result = parseColor('rgba(255,128,64,0.5)');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 0.5 });
    });

    it('should parse #RRGGBB hex format', () => {
      const result = parseColor('#ff8040');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 1 });
    });

    it('should parse #RGB short hex format', () => {
      const result = parseColor('#f84');
      expect(result).toEqual({ r: 255, g: 136, b: 68, a: 1 });
    });

    it('should parse #RRGGBBAA hex format', () => {
      const result = parseColor('#ff804080');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 0.5 });
    });

    it('should return null for transparent', () => {
      expect(parseColor('transparent')).toBeNull();
    });

    it('should return null for rgba(0,0,0,0)', () => {
      const result = parseColor('rgba(0, 0, 0, 0)');
      expect(result).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    });

    it('should return null for invalid color', () => {
      expect(parseColor('invalid')).toBeNull();
      expect(parseColor('')).toBeNull();
      expect(parseColor(null as any)).toBeNull();
    });

    it('should handle case insensitive hex', () => {
      const result = parseColor('#FF8040');
      expect(result).toEqual({ r: 255, g: 128, b: 64, a: 1 });
    });
  });

  describe('colorToRgba', () => {
    it('should convert parsed color to rgba string', () => {
      const result = colorToRgba({ r: 255, g: 128, b: 64, a: 0.5 });
      expect(result).toBe('rgba(255, 128, 64, 0.5)');
    });

    it('should handle alpha = 1', () => {
      const result = colorToRgba({ r: 255, g: 128, b: 64, a: 1 });
      expect(result).toBe('rgba(255, 128, 64, 1)');
    });
  });

  describe('isTransparent', () => {
    it('should return true for transparent keyword', () => {
      expect(isTransparent('transparent')).toBe(true);
    });

    it('should return true for rgba with 0 alpha', () => {
      expect(isTransparent('rgba(0, 0, 0, 0)')).toBe(true);
    });

    it('should return true for null/empty', () => {
      expect(isTransparent(null)).toBe(true);
      expect(isTransparent('')).toBe(true);
    });

    it('should return false for visible colors', () => {
      expect(isTransparent('rgb(255, 0, 0)')).toBe(false);
      expect(isTransparent('#ff0000')).toBe(false);
      expect(isTransparent('rgba(0, 0, 0, 0.1)')).toBe(false);
    });
  });
});
