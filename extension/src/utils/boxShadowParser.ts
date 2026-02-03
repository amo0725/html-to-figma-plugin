import type { BoxShadowData } from '../../../shared/types/designNode';

/**
 * Parse CSS box-shadow string to structured data
 * Supports multiple shadows separated by comma
 *
 * Format: [inset] <offset-x> <offset-y> [blur] [spread] <color>
 */
export function parseBoxShadow(cssBoxShadow: string | null): BoxShadowData[] {
  if (!cssBoxShadow || cssBoxShadow === 'none' || cssBoxShadow === '') {
    return [];
  }

  const shadows: BoxShadowData[] = [];

  // Split by comma, but be careful with commas inside rgba()
  const shadowStrings = splitShadows(cssBoxShadow);

  for (const shadowStr of shadowStrings) {
    const shadow = parseSingleShadow(shadowStr.trim());
    if (shadow) {
      shadows.push(shadow);
    }
  }

  return shadows;
}

/**
 * Split multiple shadows while respecting rgba() parentheses
 */
function splitShadows(cssBoxShadow: string): string[] {
  const shadows: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (const char of cssBoxShadow) {
    if (char === '(') {
      parenDepth++;
      current += char;
    } else if (char === ')') {
      parenDepth--;
      current += char;
    } else if (char === ',' && parenDepth === 0) {
      shadows.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim()) {
    shadows.push(current.trim());
  }

  return shadows;
}

/**
 * Parse a single box-shadow value
 */
function parseSingleShadow(shadowStr: string): BoxShadowData | null {
  // Check for inset keyword
  const inset = shadowStr.includes('inset');
  let str = shadowStr.replace(/inset/gi, '').trim();

  // Extract color (rgba(), rgb(), or #hex)
  let color = 'rgba(0, 0, 0, 1)';

  // Match rgba() or rgb()
  const rgbaMatch = str.match(/rgba?\([^)]+\)/i);
  if (rgbaMatch) {
    color = rgbaMatch[0];
    str = str.replace(rgbaMatch[0], '').trim();
  } else {
    // Match hex color
    const hexMatch = str.match(/#[a-f0-9]{3,8}/i);
    if (hexMatch) {
      color = hexMatch[0];
      str = str.replace(hexMatch[0], '').trim();
    }
  }

  // Parse numeric values (offset-x, offset-y, blur, spread)
  const values = str.match(/-?\d+(?:\.\d+)?(?:px)?/g);
  if (!values || values.length < 2) {
    return null;
  }

  const nums = values.map((v) => parseFloat(v));

  return {
    offsetX: nums[0] || 0,
    offsetY: nums[1] || 0,
    blur: nums[2] || 0,
    spread: nums[3] || 0,
    color,
    inset,
  };
}
