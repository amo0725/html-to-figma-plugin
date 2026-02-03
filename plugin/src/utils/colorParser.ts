/**
 * Color parsing utilities for the Figma Plugin
 * Re-exports from shared module with Figma-specific types
 */
export {
  parseColorToFigma as parseColor,
  isTransparent,
  toFigmaRGB,
} from '../../../shared/utils/colorParser';

export type { FigmaColor } from '../../../shared/utils/colorParser';
