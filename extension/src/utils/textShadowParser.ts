import type { TextShadowData } from '../../../shared/types/designNode';

/**
 * Named CSS colors that might appear in text-shadow
 */
const NAMED_COLORS = new Set([
  'black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple',
  'pink', 'gray', 'grey', 'cyan', 'magenta', 'brown', 'transparent',
  'silver', 'gold', 'navy', 'teal', 'maroon', 'olive', 'lime', 'aqua',
  'fuchsia', 'inherit', 'currentColor', 'currentcolor',
]);

/**
 * Check if a token is a color value
 */
function isColorToken(token: string): boolean {
  // Named colors
  if (NAMED_COLORS.has(token.toLowerCase())) {
    return true;
  }
  // Hex colors
  if (/^#[0-9a-fA-F]{3,8}$/.test(token)) {
    return true;
  }
  // rgb/rgba/hsl/hsla
  if (/^(rgba?|hsla?)\(/.test(token)) {
    return true;
  }
  return false;
}

/**
 * Parse a CSS text-shadow value into TextShadowData
 *
 * CSS text-shadow syntax: offset-x offset-y [blur-radius] [color]
 * Color can appear at the beginning or end
 *
 * Examples:
 * - "2px 4px 3px rgba(0, 0, 0, 0.5)"
 * - "red 2px 3px 4px"
 * - "1px 2px #ff0000"
 * - "-2px -3px 4px black"
 *
 * For multiple shadows (comma-separated), only the first one is parsed.
 */
export function parseTextShadow(textShadow: string | null): TextShadowData | null {
  if (!textShadow || textShadow === 'none' || textShadow.trim() === '') {
    return null;
  }

  // Handle multiple shadows - take only the first one
  const firstShadow = textShadow.split(/,(?![^(]*\))/)[0].trim();
  if (!firstShadow) {
    return null;
  }

  // Extract color values (rgba, rgb, hsl, hsla) with parentheses
  let color: string | null = null;
  let remaining = firstShadow;

  // Match function-style colors like rgba(0, 0, 0, 0.5)
  const funcColorMatch = remaining.match(/(rgba?\([^)]+\)|hsla?\([^)]+\))/i);
  if (funcColorMatch) {
    color = funcColorMatch[1];
    remaining = remaining.replace(funcColorMatch[1], '').trim();
  }

  // Tokenize the remaining string
  const tokens = remaining.split(/\s+/).filter(t => t.length > 0);

  // Separate length values and color tokens
  const lengths: number[] = [];

  for (const token of tokens) {
    if (isColorToken(token)) {
      if (!color) {
        color = token;
      }
    } else {
      // Try to parse as length value (px, em, rem, or plain number)
      const lengthMatch = token.match(/^(-?[\d.]+)(px|em|rem)?$/);
      if (lengthMatch) {
        lengths.push(parseFloat(lengthMatch[1]));
      }
    }
  }

  // Need at least 2 length values (offset-x, offset-y)
  if (lengths.length < 2) {
    return null;
  }

  // Default color to black if not specified
  if (!color) {
    color = 'black';
  }

  return {
    offsetX: lengths[0],
    offsetY: lengths[1],
    blur: lengths[2] ?? 0, // blur-radius is optional, defaults to 0
    color: color,
  };
}
