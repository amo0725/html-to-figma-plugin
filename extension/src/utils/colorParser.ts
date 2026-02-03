/**
 * Parsed color structure
 */
export interface ParsedColor {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
  a: number; // 0-1
}

/**
 * Parse CSS color string to ParsedColor
 * Supports: rgb(), rgba(), #RGB, #RRGGBB, #RRGGBBAA, transparent
 */
export function parseColor(cssColor: string | null): ParsedColor | null {
  if (!cssColor || cssColor === 'transparent') {
    return null;
  }

  // Handle rgb() and rgba()
  const rgbaMatch = cssColor.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/
  );
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10),
      g: parseInt(rgbaMatch[2], 10),
      b: parseInt(rgbaMatch[3], 10),
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1,
    };
  }

  // Handle #RRGGBBAA (8 chars)
  const hex8Match = cssColor.match(/^#([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})$/i);
  if (hex8Match) {
    return {
      r: parseInt(hex8Match[1], 16),
      g: parseInt(hex8Match[2], 16),
      b: parseInt(hex8Match[3], 16),
      a: Math.round((parseInt(hex8Match[4], 16) / 255) * 100) / 100,
    };
  }

  // Handle #RRGGBB (6 chars)
  const hex6Match = cssColor.match(/^#([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})$/i);
  if (hex6Match) {
    return {
      r: parseInt(hex6Match[1], 16),
      g: parseInt(hex6Match[2], 16),
      b: parseInt(hex6Match[3], 16),
      a: 1,
    };
  }

  // Handle #RGB (3 chars)
  const hex3Match = cssColor.match(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i);
  if (hex3Match) {
    return {
      r: parseInt(hex3Match[1] + hex3Match[1], 16),
      g: parseInt(hex3Match[2] + hex3Match[2], 16),
      b: parseInt(hex3Match[3] + hex3Match[3], 16),
      a: 1,
    };
  }

  return null;
}

/**
 * Convert ParsedColor to rgba() string
 */
export function colorToRgba(color: ParsedColor): string {
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`;
}

/**
 * Check if a color is transparent or invisible
 */
export function isTransparent(cssColor: string | null): boolean {
  if (!cssColor || cssColor === '' || cssColor === 'transparent') {
    return true;
  }

  const parsed = parseColor(cssColor);
  if (!parsed) {
    return true;
  }

  return parsed.a === 0;
}
