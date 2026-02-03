/**
 * Color parsing utilities for the Chrome Extension
 * Re-exports from shared module with extension-specific types
 */
export {
  parseColorTo255 as parseColor,
  colorToRgba,
  isTransparent,
} from '../../../shared/utils/colorParser';

export type { ParsedColor } from '../../../shared/utils/colorParser';
