/**
 * Parsed color for Figma (0-1 scale)
 */
export interface FigmaColor {
  r: number; // 0-1
  g: number; // 0-1
  b: number; // 0-1
  a: number; // 0-1
}

/**
 * Parse CSS color string to Figma-compatible color
 * Supports: rgb(), rgba(), #RGB, #RRGGBB, #RRGGBBAA
 */
export function parseColor(cssColor: string | null): FigmaColor | null {
  if (!cssColor || cssColor === 'transparent') {
    return null;
  }

  // Handle rgb() and rgba()
  const rgbaMatch = cssColor.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/
  );
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10) / 255,
      g: parseInt(rgbaMatch[2], 10) / 255,
      b: parseInt(rgbaMatch[3], 10) / 255,
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1,
    };
  }

  // Handle #RRGGBBAA (8 chars)
  const hex8Match = cssColor.match(/^#([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})$/i);
  if (hex8Match) {
    return {
      r: parseInt(hex8Match[1], 16) / 255,
      g: parseInt(hex8Match[2], 16) / 255,
      b: parseInt(hex8Match[3], 16) / 255,
      a: parseInt(hex8Match[4], 16) / 255,
    };
  }

  // Handle #RRGGBB (6 chars)
  const hex6Match = cssColor.match(/^#([a-f0-9]{2})([a-f0-9]{2})([a-f0-9]{2})$/i);
  if (hex6Match) {
    return {
      r: parseInt(hex6Match[1], 16) / 255,
      g: parseInt(hex6Match[2], 16) / 255,
      b: parseInt(hex6Match[3], 16) / 255,
      a: 1,
    };
  }

  // Handle #RGB (3 chars)
  const hex3Match = cssColor.match(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i);
  if (hex3Match) {
    return {
      r: parseInt(hex3Match[1] + hex3Match[1], 16) / 255,
      g: parseInt(hex3Match[2] + hex3Match[2], 16) / 255,
      b: parseInt(hex3Match[3] + hex3Match[3], 16) / 255,
      a: 1,
    };
  }

  return null;
}

/**
 * Check if a color is transparent or invisible
 */
export function isTransparent(cssColor: string | null): boolean {
  if (!cssColor || cssColor === '' || cssColor === 'transparent') {
    return true;
  }

  // Check for rgba(0, 0, 0, 0) pattern
  if (cssColor === 'rgba(0, 0, 0, 0)') {
    return true;
  }

  const parsed = parseColor(cssColor);
  if (!parsed) {
    return true;
  }

  return parsed.a === 0;
}

/**
 * Convert FigmaColor to RGB object (for Figma API)
 */
export function toFigmaRGB(color: FigmaColor): { r: number; g: number; b: number } {
  return { r: color.r, g: color.g, b: color.b };
}
