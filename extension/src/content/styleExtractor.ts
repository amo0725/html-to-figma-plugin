import type { NodeStyles, LayoutInfo } from '../../../shared/types/designNode';
import { parseBoxShadow } from '../utils/boxShadowParser';
import { parseGradient } from '../utils/gradientParser';
import { parseTextShadow } from '../utils/textShadowParser';

/**
 * Type for accessing backdrop filter properties safely
 */
type StyleWithBackdropFilter = CSSStyleDeclaration & {
  backdropFilter: string;
  webkitBackdropFilter?: string;
};

/**
 * Parse a CSS dimension value (e.g., "16px") to a number
 */
function parseDimension(value: string): number {
  const num = parseFloat(value);
  return isNaN(num) ? 0 : num;
}

/**
 * Extract URL from background-image if it's a url(), not a gradient
 */
function extractBackgroundImageUrl(backgroundImage: string | null): string | null {
  if (!backgroundImage || backgroundImage === 'none') {
    return null;
  }

  // If it's a gradient, return null (handled by parseGradient)
  if (
    backgroundImage.includes('linear-gradient') ||
    backgroundImage.includes('radial-gradient') ||
    backgroundImage.includes('conic-gradient')
  ) {
    return null;
  }

  // Extract url(...)
  const urlMatch = backgroundImage.match(/url\(["']?(.*?)["']?\)/);
  if (urlMatch) {
    return urlMatch[1];
  }

  return null;
}

/**
 * Get backdrop filter value from computed styles (with fallback for webkit prefix)
 */
function getBackdropFilter(computed: CSSStyleDeclaration): string | null {
  const styles = computed as StyleWithBackdropFilter;
  const value = styles.backdropFilter || styles.webkitBackdropFilter;
  return value && value !== 'none' ? value : null;
}

/**
 * Extract all computed styles from an element into NodeStyles structure
 */
export function extractStyles(computed: CSSStyleDeclaration): NodeStyles {
  return {
    // Background
    backgroundColor: computed.backgroundColor || null,
    backgroundGradient: parseGradient(computed.backgroundImage),
    backgroundImage: extractBackgroundImageUrl(computed.backgroundImage),

    // Text
    color: computed.color || null,
    fontSize: parseDimension(computed.fontSize),
    fontWeight: computed.fontWeight,
    fontFamily: computed.fontFamily,
    fontStyle: computed.fontStyle,
    lineHeight: computed.lineHeight === 'normal' ? 'normal' : parseDimension(computed.lineHeight),
    letterSpacing: parseDimension(computed.letterSpacing),
    textAlign: computed.textAlign as 'left' | 'center' | 'right' | 'justify',
    textDecoration: computed.textDecoration,
    textTransform: computed.textTransform,
    whiteSpace: computed.whiteSpace,
    wordBreak: computed.wordBreak,
    textOverflow: computed.textOverflow,

    // Border
    borderTopWidth: parseDimension(computed.borderTopWidth),
    borderRightWidth: parseDimension(computed.borderRightWidth),
    borderBottomWidth: parseDimension(computed.borderBottomWidth),
    borderLeftWidth: parseDimension(computed.borderLeftWidth),
    borderTopColor: computed.borderTopColor || null,
    borderRightColor: computed.borderRightColor || null,
    borderBottomColor: computed.borderBottomColor || null,
    borderLeftColor: computed.borderLeftColor || null,
    borderTopStyle: computed.borderTopStyle,
    borderRightStyle: computed.borderRightStyle,
    borderBottomStyle: computed.borderBottomStyle,
    borderLeftStyle: computed.borderLeftStyle,
    borderTopLeftRadius: parseDimension(computed.borderTopLeftRadius),
    borderTopRightRadius: parseDimension(computed.borderTopRightRadius),
    borderBottomRightRadius: parseDimension(computed.borderBottomRightRadius),
    borderBottomLeftRadius: parseDimension(computed.borderBottomLeftRadius),

    // Spacing
    paddingTop: parseDimension(computed.paddingTop),
    paddingRight: parseDimension(computed.paddingRight),
    paddingBottom: parseDimension(computed.paddingBottom),
    paddingLeft: parseDimension(computed.paddingLeft),
    marginTop: parseDimension(computed.marginTop),
    marginRight: parseDimension(computed.marginRight),
    marginBottom: parseDimension(computed.marginBottom),
    marginLeft: parseDimension(computed.marginLeft),

    // Effects
    opacity: parseFloat(computed.opacity) || 1,
    boxShadows: parseBoxShadow(computed.boxShadow).length > 0 ? parseBoxShadow(computed.boxShadow) : null,
    textShadow: parseTextShadow(computed.textShadow),
    filter: computed.filter !== 'none' ? computed.filter : null,
    backdropFilter: getBackdropFilter(computed),
    mixBlendMode: computed.mixBlendMode,

    // Overflow
    overflowX: computed.overflowX,
    overflowY: computed.overflowY,

    // Transform
    transform: computed.transform !== 'none' ? computed.transform : null,
    transformOrigin: computed.transformOrigin,

    // Other
    cursor: computed.cursor,
    pointerEvents: computed.pointerEvents,
    zIndex: computed.zIndex === 'auto' ? 'auto' : parseInt(computed.zIndex, 10),
    position: computed.position,
    display: computed.display,
    objectFit: computed.objectFit,
  };
}

/**
 * Extract layout information for Flexbox/Grid conversion
 */
export function extractLayoutInfo(computed: CSSStyleDeclaration): LayoutInfo | undefined {
  const display = computed.display;

  const layout: LayoutInfo = {
    display: display as LayoutInfo['display'],
  };

  if (display === 'flex' || display === 'inline-flex') {
    layout.flexDirection = computed.flexDirection as LayoutInfo['flexDirection'];
    layout.flexWrap = computed.flexWrap as LayoutInfo['flexWrap'];
    layout.justifyContent = computed.justifyContent;
    layout.alignItems = computed.alignItems;
    layout.alignContent = computed.alignContent;
    layout.gap = parseDimension(computed.gap) || 0;
    layout.rowGap = parseDimension(computed.rowGap) || 0;
    layout.columnGap = parseDimension(computed.columnGap) || 0;
  }

  if (display === 'grid' || display === 'inline-grid') {
    layout.gridTemplateColumns = computed.gridTemplateColumns;
    layout.gridTemplateRows = computed.gridTemplateRows;
    layout.gap = parseDimension(computed.gap) || 0;
    layout.rowGap = parseDimension(computed.rowGap) || 0;
    layout.columnGap = parseDimension(computed.columnGap) || 0;
    layout.justifyContent = computed.justifyContent;
    layout.alignItems = computed.alignItems;
  }

  return layout;
}
