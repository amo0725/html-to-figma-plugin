import { parseGradient } from './gradientParser';

describe('gradientParser', () => {
  describe('parseGradient', () => {
    it('should return null for none or invalid input', () => {
      expect(parseGradient('none')).toBeNull();
      expect(parseGradient('')).toBeNull();
      expect(parseGradient(null as any)).toBeNull();
      expect(parseGradient('rgb(255, 0, 0)')).toBeNull();
    });

    it('should parse simple linear-gradient with angle', () => {
      const result = parseGradient('linear-gradient(135deg, #667eea 0%, #764ba2 100%)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('linear');
      expect(result!.angle).toBe(135);
      expect(result!.stops).toHaveLength(2);
      expect(result!.stops[0].color).toBe('#667eea');
      expect(result!.stops[0].position).toBe(0);
      expect(result!.stops[1].color).toBe('#764ba2');
      expect(result!.stops[1].position).toBe(1);
    });

    it('should parse linear-gradient with rgba colors', () => {
      const result = parseGradient('linear-gradient(180deg, rgba(255, 255, 255, 0.8) 0%, rgba(0, 0, 0, 0.5) 100%)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('linear');
      expect(result!.angle).toBe(180);
      expect(result!.stops[0].color).toBe('rgba(255, 255, 255, 0.8)');
      expect(result!.stops[1].color).toBe('rgba(0, 0, 0, 0.5)');
    });

    it('should parse linear-gradient with direction keywords', () => {
      const result = parseGradient('linear-gradient(to right, #ff0000 0%, #0000ff 100%)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('linear');
      expect(result!.angle).toBe(90); // to right = 90deg
    });

    it('should parse linear-gradient to bottom', () => {
      const result = parseGradient('linear-gradient(to bottom, red 0%, blue 100%)');

      expect(result).not.toBeNull();
      expect(result!.angle).toBe(180); // to bottom = 180deg
    });

    it('should parse linear-gradient to top', () => {
      const result = parseGradient('linear-gradient(to top, red 0%, blue 100%)');

      expect(result).not.toBeNull();
      expect(result!.angle).toBe(0); // to top = 0deg
    });

    it('should parse linear-gradient to left', () => {
      const result = parseGradient('linear-gradient(to left, red 0%, blue 100%)');

      expect(result).not.toBeNull();
      expect(result!.angle).toBe(270); // to left = 270deg
    });

    it('should parse linear-gradient with multiple stops', () => {
      const result = parseGradient('linear-gradient(90deg, red 0%, yellow 50%, blue 100%)');

      expect(result).not.toBeNull();
      expect(result!.stops).toHaveLength(3);
      expect(result!.stops[0].position).toBe(0);
      expect(result!.stops[1].position).toBe(0.5);
      expect(result!.stops[2].position).toBe(1);
    });

    it('should parse radial-gradient', () => {
      const result = parseGradient('radial-gradient(circle, #fff 0%, #000 100%)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('radial');
      expect(result!.stops).toHaveLength(2);
    });

    it('should parse radial-gradient with at position', () => {
      const result = parseGradient('radial-gradient(circle at center, #fff 0%, #000 100%)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('radial');
      expect(result!.position).toContain('center');
    });

    it('should handle stops without explicit positions', () => {
      const result = parseGradient('linear-gradient(90deg, red, yellow, blue)');

      expect(result).not.toBeNull();
      expect(result!.stops).toHaveLength(3);
      expect(result!.stops[0].position).toBe(0);
      expect(result!.stops[1].position).toBe(0.5);
      expect(result!.stops[2].position).toBe(1);
    });

    it('should parse default linear-gradient (no angle)', () => {
      const result = parseGradient('linear-gradient(#667eea, #764ba2)');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('linear');
      expect(result!.angle).toBe(180); // default is to bottom = 180deg
      expect(result!.stops).toHaveLength(2);
    });
  });
});
