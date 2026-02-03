import type { GradientData, GradientStop } from '../../../shared/types/designNode';

/**
 * Direction keywords to angle mapping
 */
const DIRECTION_TO_ANGLE: Record<string, number> = {
  'to top': 0,
  'to top right': 45,
  'to right': 90,
  'to bottom right': 135,
  'to bottom': 180,
  'to bottom left': 225,
  'to left': 270,
  'to top left': 315,
};

/**
 * Parse CSS gradient string to structured data
 * Supports: linear-gradient, radial-gradient
 */
export function parseGradient(cssGradient: string | null): GradientData | null {
  if (!cssGradient || cssGradient === 'none' || cssGradient === '') {
    return null;
  }

  const trimmed = cssGradient.trim();

  if (trimmed.startsWith('linear-gradient')) {
    return parseLinearGradient(trimmed);
  }

  if (trimmed.startsWith('radial-gradient')) {
    return parseRadialGradient(trimmed);
  }

  // Unsupported gradient type
  return null;
}

/**
 * Parse linear-gradient
 */
function parseLinearGradient(gradient: string): GradientData | null {
  // Extract content inside parentheses
  const match = gradient.match(/linear-gradient\((.+)\)/);
  if (!match) return null;

  const content = match[1].trim();

  // Split by comma, respecting parentheses
  const parts = splitGradientParts(content);
  if (parts.length < 2) return null;

  let angle = 180; // default: to bottom
  let colorStopStart = 0;

  // Check if first part is angle or direction
  const firstPart = parts[0].trim();

  // Check for angle (e.g., "135deg")
  const angleMatch = firstPart.match(/^(-?\d+(?:\.\d+)?)\s*deg$/);
  if (angleMatch) {
    angle = parseFloat(angleMatch[1]);
    colorStopStart = 1;
  }
  // Check for direction (e.g., "to right")
  else if (firstPart.startsWith('to ')) {
    const direction = firstPart.toLowerCase();
    if (DIRECTION_TO_ANGLE[direction] !== undefined) {
      angle = DIRECTION_TO_ANGLE[direction];
    }
    colorStopStart = 1;
  }

  // Parse color stops
  const colorStopStrings = parts.slice(colorStopStart);
  const stops = parseColorStops(colorStopStrings);

  if (stops.length < 2) return null;

  return {
    type: 'linear',
    angle,
    stops,
  };
}

/**
 * Parse radial-gradient
 */
function parseRadialGradient(gradient: string): GradientData | null {
  // Extract content inside parentheses
  const match = gradient.match(/radial-gradient\((.+)\)/);
  if (!match) return null;

  const content = match[1].trim();

  // Split by comma, respecting parentheses
  const parts = splitGradientParts(content);
  if (parts.length < 2) return null;

  let position: string | undefined;
  let colorStopStart = 0;

  // Check if first part contains shape/position info
  const firstPart = parts[0].trim().toLowerCase();

  // Check for shape keywords (circle, ellipse) and/or "at" position
  if (firstPart.includes('circle') || firstPart.includes('ellipse') || firstPart.includes('at ')) {
    position = firstPart;
    colorStopStart = 1;
  }

  // Parse color stops
  const colorStopStrings = parts.slice(colorStopStart);
  const stops = parseColorStops(colorStopStrings);

  if (stops.length < 2) return null;

  return {
    type: 'radial',
    stops,
    position,
  };
}

/**
 * Split gradient content by comma, respecting parentheses
 */
function splitGradientParts(content: string): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (const char of content) {
    if (char === '(') {
      parenDepth++;
      current += char;
    } else if (char === ')') {
      parenDepth--;
      current += char;
    } else if (char === ',' && parenDepth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * Parse color stop strings into GradientStop array
 */
function parseColorStops(stopStrings: string[]): GradientStop[] {
  const stops: GradientStop[] = [];
  const totalStops = stopStrings.length;

  for (let i = 0; i < totalStops; i++) {
    const stopStr = stopStrings[i].trim();
    const { color, position } = parseColorStop(stopStr, i, totalStops);

    if (color) {
      stops.push({ color, position });
    }
  }

  return stops;
}

/**
 * Parse a single color stop string
 */
function parseColorStop(
  stopStr: string,
  index: number,
  total: number
): { color: string; position: number } {
  // Try to extract position percentage
  const percentMatch = stopStr.match(/(\d+(?:\.\d+)?)\s*%\s*$/);

  let position: number;
  let colorStr: string;

  if (percentMatch) {
    position = parseFloat(percentMatch[1]) / 100;
    colorStr = stopStr.slice(0, stopStr.lastIndexOf(percentMatch[0])).trim();
  } else {
    // No explicit position - distribute evenly
    position = total > 1 ? index / (total - 1) : 0;
    colorStr = stopStr.trim();
  }

  return { color: colorStr, position };
}
