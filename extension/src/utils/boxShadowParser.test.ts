import { parseBoxShadow } from './boxShadowParser';

describe('boxShadowParser', () => {
  describe('parseBoxShadow', () => {
    it('should parse simple box-shadow', () => {
      const result = parseBoxShadow('0 2px 4px rgba(0, 0, 0, 0.1)');
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        offsetX: 0,
        offsetY: 2,
        blur: 4,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.1)',
        inset: false,
      });
    });

    it('should parse box-shadow with spread', () => {
      const result = parseBoxShadow('0 4px 8px 2px rgba(0, 0, 0, 0.2)');
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        offsetX: 0,
        offsetY: 4,
        blur: 8,
        spread: 2,
        color: 'rgba(0, 0, 0, 0.2)',
        inset: false,
      });
    });

    it('should parse inset box-shadow', () => {
      const result = parseBoxShadow('inset 0 2px 4px rgba(0, 0, 0, 0.1)');
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        offsetX: 0,
        offsetY: 2,
        blur: 4,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.1)',
        inset: true,
      });
    });

    it('should parse multiple box-shadows', () => {
      const result = parseBoxShadow('0 2px 4px rgba(0, 0, 0, 0.1), 0 8px 16px rgba(0, 0, 0, 0.1)');
      expect(result).toHaveLength(2);
      expect(result[0].offsetY).toBe(2);
      expect(result[1].offsetY).toBe(8);
    });

    it('should parse negative offsets', () => {
      const result = parseBoxShadow('-2px -4px 8px rgba(0, 0, 0, 0.1)');
      expect(result).toHaveLength(1);
      expect(result[0].offsetX).toBe(-2);
      expect(result[0].offsetY).toBe(-4);
    });

    it('should parse hex colors', () => {
      const result = parseBoxShadow('0 2px 4px #000000');
      expect(result).toHaveLength(1);
      expect(result[0].color).toBe('#000000');
    });

    it('should return empty array for none', () => {
      expect(parseBoxShadow('none')).toEqual([]);
    });

    it('should return empty array for invalid input', () => {
      expect(parseBoxShadow('')).toEqual([]);
      expect(parseBoxShadow(null as any)).toEqual([]);
    });
  });
});
