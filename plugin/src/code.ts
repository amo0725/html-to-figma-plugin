import type { CaptureData, DesignNode, NodeStyles, GradientData, TextSegment } from '../../shared/types/designNode';
import type { UIToMainMessage, ImportOptions, ProgressMessage, ImportCompleteMessage, ImportErrorMessage } from './types/messages';
import { parseColor, isTransparent, toFigmaRGB, FigmaColor } from './utils/colorParser';

// Show UI
figma.showUI(__html__, { width: 400, height: 600 });

// Message handler
figma.ui.onmessage = async (msg: UIToMainMessage) => {
  try {
    switch (msg.type) {
      case 'import-capture':
        await importCapture(msg.captureData, msg.options);
        break;

      case 'cancel-import':
        // TODO: Implement cancel
        break;

      case 'fetch-captures':
      case 'fetch-capture-detail':
        // These are handled by the UI directly via fetch
        break;
    }
  } catch (error) {
    sendError(String(error));
  }
};

/**
 * Send progress update to UI
 */
function sendProgress(progress: number, message: string): void {
  const msg: ProgressMessage = { type: 'progress', progress, message };
  figma.ui.postMessage(msg);
}

/**
 * Send completion message to UI
 */
function sendComplete(nodeCount: number): void {
  const msg: ImportCompleteMessage = { type: 'import-complete', nodeCount };
  figma.ui.postMessage(msg);
}

/**
 * Send error message to UI
 */
function sendError(error: string): void {
  const msg: ImportErrorMessage = { type: 'import-error', error };
  figma.ui.postMessage(msg);
}

/**
 * Map CSS font-weight to Figma font style name
 * Inter font supports: Thin, Extra Light, Light, Regular, Medium, Semi Bold, Bold, Extra Bold, Black
 */
function mapFontWeight(fontWeight: string): string {
  // Normalize to number
  let weight: number;

  if (fontWeight === 'normal') {
    weight = 400;
  } else if (fontWeight === 'bold') {
    weight = 700;
  } else {
    weight = parseInt(fontWeight, 10) || 400;
  }

  // Map to Inter font styles
  if (weight <= 100) return 'Thin';
  if (weight <= 200) return 'Extra Light';
  if (weight <= 300) return 'Light';
  if (weight <= 400) return 'Regular';
  if (weight <= 500) return 'Medium';
  if (weight <= 600) return 'Semi Bold';
  if (weight <= 700) return 'Bold';
  if (weight <= 800) return 'Extra Bold';
  return 'Black'; // 900+
}

/**
 * Map CSS mix-blend-mode to Figma BlendMode
 */
function mapBlendMode(cssBlendMode: string): BlendMode {
  const blendMap: Record<string, BlendMode> = {
    normal: 'NORMAL',
    multiply: 'MULTIPLY',
    screen: 'SCREEN',
    overlay: 'OVERLAY',
    darken: 'DARKEN',
    lighten: 'LIGHTEN',
    'color-dodge': 'COLOR_DODGE',
    'color-burn': 'COLOR_BURN',
    'hard-light': 'HARD_LIGHT',
    'soft-light': 'SOFT_LIGHT',
    difference: 'DIFFERENCE',
    exclusion: 'EXCLUSION',
    hue: 'HUE',
    saturation: 'SATURATION',
    color: 'COLOR',
    luminosity: 'LUMINOSITY',
  };
  return blendMap[cssBlendMode] || 'NORMAL';
}

/**
 * Convert CSS angle (deg) to Figma gradient transform matrix
 * CSS gradient angles: 0deg = to top, 90deg = to right, 180deg = to bottom
 * Figma gradient transform: 2x3 matrix [[a,b,tx],[c,d,ty]]
 */
function angleToGradientTransform(angleDeg: number): Transform {
  // Convert CSS angle to radians (CSS: 0=up, clockwise; Figma: needs adjustment)
  // CSS 0deg = to top, Figma default is left-to-right
  // We need to rotate the gradient line
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;

  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  // Gradient transform is applied to a 0-1 coordinate space
  // We need to position the gradient so it spans the full shape
  return [
    [cos, sin, 0.5 - cos * 0.5 - sin * 0.5],
    [-sin, cos, 0.5 + sin * 0.5 - cos * 0.5],
  ];
}

/**
 * Build gradient fill from GradientData
 */
function buildGradientFill(gradient: GradientData): GradientPaint {
  const stops: ColorStop[] = gradient.stops.map((stop) => {
    const color = parseColor(stop.color);
    return {
      position: stop.position,
      color: color
        ? { r: color.r, g: color.g, b: color.b, a: color.a }
        : { r: 0, g: 0, b: 0, a: 1 },
    };
  });

  if (gradient.type === 'linear') {
    return {
      type: 'GRADIENT_LINEAR',
      gradientStops: stops,
      gradientTransform: angleToGradientTransform(gradient.angle || 180),
    };
  }

  if (gradient.type === 'radial') {
    return {
      type: 'GRADIENT_RADIAL',
      gradientStops: stops,
      // Default radial gradient: centered, circular
      gradientTransform: [
        [1, 0, 0],
        [0, 1, 0],
      ],
    };
  }

  // Fallback: conic or unknown → treat as linear
  return {
    type: 'GRADIENT_LINEAR',
    gradientStops: stops,
    gradientTransform: angleToGradientTransform(gradient.angle || 180),
  };
}

/**
 * Build fills from styles
 */
function buildFills(styles: NodeStyles): Paint[] {
  const fills: Paint[] = [];

  // Check for gradient first
  if (styles.backgroundGradient) {
    fills.push(buildGradientFill(styles.backgroundGradient));
  } else if (styles.backgroundColor && !isTransparent(styles.backgroundColor)) {
    const color = parseColor(styles.backgroundColor);
    if (color) {
      fills.push({
        type: 'SOLID',
        color: toFigmaRGB(color),
        opacity: color.a,
      });
    }
  }

  return fills;
}

/**
 * Build effects from styles (box-shadow, backdrop-filter)
 */
function buildEffects(styles: NodeStyles): Effect[] {
  const effects: Effect[] = [];

  // Box shadows
  if (styles.boxShadows && styles.boxShadows.length > 0) {
    for (const shadow of styles.boxShadows) {
      const color = parseColor(shadow.color);
      if (!color) continue;

      effects.push({
        type: shadow.inset ? 'INNER_SHADOW' : 'DROP_SHADOW',
        color: { r: color.r, g: color.g, b: color.b, a: color.a },
        offset: { x: shadow.offsetX, y: shadow.offsetY },
        radius: shadow.blur,
        spread: shadow.spread,
        visible: true,
        blendMode: 'NORMAL',
      });
    }
  }

  // Backdrop filter (blur)
  if (styles.backdropFilter) {
    const blurMatch = styles.backdropFilter.match(/blur\((\d+(?:\.\d+)?)(px)?\)/);
    if (blurMatch) {
      effects.push({
        type: 'BACKGROUND_BLUR',
        radius: parseFloat(blurMatch[1]),
        visible: true,
      });
    }
  }

  return effects;
}

/**
 * Build strokes from styles
 */
function buildStrokes(styles: NodeStyles): Paint[] {
  const strokes: Paint[] = [];

  // Check if any border has width
  const hasTopBorder = styles.borderTopWidth > 0 && styles.borderTopStyle !== 'none';
  const hasRightBorder = styles.borderRightWidth > 0 && styles.borderRightStyle !== 'none';
  const hasBottomBorder = styles.borderBottomWidth > 0 && styles.borderBottomStyle !== 'none';
  const hasLeftBorder = styles.borderLeftWidth > 0 && styles.borderLeftStyle !== 'none';

  if (hasTopBorder || hasRightBorder || hasBottomBorder || hasLeftBorder) {
    // Use top border color as the primary color
    const borderColor = styles.borderTopColor || styles.borderRightColor || styles.borderBottomColor || styles.borderLeftColor;
    if (borderColor) {
      const color = parseColor(borderColor);
      if (color) {
        strokes.push({
          type: 'SOLID',
          color: toFigmaRGB(color),
          opacity: color.a,
        });
      }
    }
  }

  return strokes;
}

/**
 * Build a Frame node
 */
function buildFrameNode(designNode: DesignNode): FrameNode {
  const frame = figma.createFrame();
  const s = designNode.styles;

  // Size
  frame.resize(
    Math.max(designNode.width, 0.01),
    Math.max(designNode.height, 0.01)
  );

  // Background
  const fills = buildFills(s);
  frame.fills = fills.length > 0 ? fills : [];

  // Border
  const strokes = buildStrokes(s);
  frame.strokes = strokes;

  // Border weight (use max of all sides)
  const maxBorderWidth = Math.max(
    s.borderTopWidth || 0,
    s.borderRightWidth || 0,
    s.borderBottomWidth || 0,
    s.borderLeftWidth || 0
  );
  if (maxBorderWidth > 0) {
    frame.strokeWeight = maxBorderWidth;
  }

  // Corner radius
  frame.topLeftRadius = s.borderTopLeftRadius || 0;
  frame.topRightRadius = s.borderTopRightRadius || 0;
  frame.bottomRightRadius = s.borderBottomRightRadius || 0;
  frame.bottomLeftRadius = s.borderBottomLeftRadius || 0;

  // Opacity
  frame.opacity = s.opacity;

  // Clip content (clip for hidden/auto/scroll, only visible doesn't clip)
  frame.clipsContent = s.overflowX !== 'visible' && s.overflowY !== 'visible';

  // Effects (box-shadow, backdrop-filter)
  const effects = buildEffects(s);
  if (effects.length > 0) {
    frame.effects = effects;
  }

  // Blend mode
  if (s.mixBlendMode && s.mixBlendMode !== 'normal') {
    frame.blendMode = mapBlendMode(s.mixBlendMode);
  }

  return frame;
}

/**
 * Font family aliases - map CSS fonts to Figma-compatible fonts
 */
const FONT_FAMILY_ALIASES: Record<string, string> = {
  '-apple-system': 'SF Pro Text',
  'BlinkMacSystemFont': 'SF Pro Text',
  'system-ui': 'Inter',
  'Segoe UI': 'Segoe UI',
  'Roboto': 'Roboto',
  'Helvetica Neue': 'Helvetica Neue',
  'Helvetica': 'Helvetica',
  'Arial': 'Arial',
  'sans-serif': 'Inter',
  'serif': 'Georgia',
  'Georgia': 'Georgia',
  'Times New Roman': 'Times New Roman',
  'monospace': 'Roboto Mono',
  'Courier New': 'Courier New',
  'Courier': 'Courier New',
};

// Cache for resolved fonts to avoid repeated load attempts
const fontCache = new Map<string, FontName | null>();

/**
 * Parse CSS font-family string into array of font names
 */
function parseFontFamily(fontFamily: string): string[] {
  return fontFamily
    .split(',')
    .map(f => f.trim().replace(/^['"]|['"]$/g, ''))
    .filter(f => f.length > 0);
}

/**
 * Try to resolve a font family to a Figma-compatible font
 * Returns the first available font from the font stack
 */
async function resolveFontFamily(fontFamily: string, fontStyle: string): Promise<FontName> {
  const families = parseFontFamily(fontFamily);

  for (const family of families) {
    const resolvedFamily = FONT_FAMILY_ALIASES[family] || family;
    const cacheKey = `${resolvedFamily}::${fontStyle}`;

    // Check cache first
    if (fontCache.has(cacheKey)) {
      const cached = fontCache.get(cacheKey);
      if (cached) return cached;
      continue; // null means this font failed before
    }

    try {
      const fontName = { family: resolvedFamily, style: fontStyle };
      await figma.loadFontAsync(fontName);
      fontCache.set(cacheKey, fontName);
      return fontName;
    } catch {
      // Try with Regular style if specific style not available
      if (fontStyle !== 'Regular') {
        try {
          const regularFontName = { family: resolvedFamily, style: 'Regular' };
          await figma.loadFontAsync(regularFontName);
          fontCache.set(cacheKey, regularFontName);
          return regularFontName;
        } catch {
          // Font not available at all
        }
      }
      fontCache.set(cacheKey, null);
    }
  }

  // Ultimate fallback to Inter
  const fallback = { family: 'Inter', style: fontStyle };
  try {
    await figma.loadFontAsync(fallback);
    return fallback;
  } catch {
    return { family: 'Inter', style: 'Regular' };
  }
}

/**
 * Get the Figma font style name combining weight and italic
 * Font styles: Regular, Italic, Bold, Bold Italic, etc.
 */
function getFigmaFontStyle(fontWeight: string, fontStyle: string): string {
  const weightName = mapFontWeight(fontWeight);
  const isItalic = fontStyle === 'italic' || fontStyle === 'oblique';

  if (isItalic) {
    if (weightName === 'Regular') {
      return 'Italic';
    }
    return `${weightName} Italic`;
  }

  return weightName;
}

/**
 * Normalize whitespace in text segments
 * - Collapse multiple spaces/newlines into single space
 * - Trim leading/trailing whitespace from segments at boundaries
 */
function normalizeSegments(segments: TextSegment[]): TextSegment[] {
  return segments
    .map(segment => ({
      ...segment,
      // Replace newlines and multiple spaces with single space
      text: segment.text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' '),
    }))
    .filter(segment => segment.text.length > 0); // Remove empty segments
}

/**
 * Build mixed-style text by applying different styles to different ranges
 */
async function buildMixedStyleText(textNode: TextNode, segments: TextSegment[]): Promise<void> {
  // Normalize whitespace in segments
  const normalizedSegments = normalizeSegments(segments);

  if (normalizedSegments.length === 0) {
    return;
  }

  // Load default font first (required before setting characters)
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

  // Set full text content first
  const fullText = normalizedSegments.map(s => s.text).join('');
  textNode.characters = fullText;

  // Apply styles to each segment range
  let offset = 0;
  for (const segment of normalizedSegments) {
    const start = offset;
    const end = offset + segment.text.length;

    if (start >= end) {
      offset = end;
      continue;
    }

    // Font name (resolve from CSS font-family, combining weight and italic)
    const fontStyle = getFigmaFontStyle(segment.styles.fontWeight, segment.styles.fontStyle);
    const resolvedFont = await resolveFontFamily(segment.styles.fontFamily, fontStyle);
    textNode.setRangeFontName(start, end, resolvedFont);

    // Font size
    if (segment.styles.fontSize > 0) {
      textNode.setRangeFontSize(start, end, segment.styles.fontSize);
    }

    // Text color
    if (segment.styles.color && !isTransparent(segment.styles.color)) {
      const color = parseColor(segment.styles.color);
      if (color) {
        textNode.setRangeFills(start, end, [{
          type: 'SOLID',
          color: toFigmaRGB(color),
          opacity: color.a,
        }]);
      }
    }

    // Letter spacing
    if (segment.styles.letterSpacing !== 0) {
      textNode.setRangeLetterSpacing(start, end, { value: segment.styles.letterSpacing, unit: 'PIXELS' });
    }

    // Text decoration
    if (segment.styles.textDecoration.includes('underline')) {
      textNode.setRangeTextDecoration(start, end, 'UNDERLINE');
    } else if (segment.styles.textDecoration.includes('line-through')) {
      textNode.setRangeTextDecoration(start, end, 'STRIKETHROUGH');
    }

    // Text case
    if (segment.styles.textTransform === 'uppercase') {
      textNode.setRangeTextCase(start, end, 'UPPER');
    } else if (segment.styles.textTransform === 'lowercase') {
      textNode.setRangeTextCase(start, end, 'LOWER');
    } else if (segment.styles.textTransform === 'capitalize') {
      textNode.setRangeTextCase(start, end, 'TITLE');
    }

    offset = end;
  }
}

/**
 * Build a Text node
 */
async function buildTextNode(designNode: DesignNode): Promise<TextNode> {
  const textNode = figma.createText();
  const s = designNode.styles;

  // Load default font first (required before setting characters)
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

  // Check if we have mixed-style text segments
  if (designNode.textSegments && designNode.textSegments.length > 1) {
    await buildMixedStyleText(textNode, designNode.textSegments);
  } else {
    // Single style text - resolve font from CSS font-family
    const figmaFontStyle = getFigmaFontStyle(s.fontWeight, s.fontStyle);
    const resolvedFont = await resolveFontFamily(s.fontFamily, figmaFontStyle);
    textNode.fontName = resolvedFont;

    // Set text content
    textNode.characters = designNode.textContent || '';

    // Font size
    textNode.fontSize = s.fontSize || 14;

    // Text color
    if (s.color && !isTransparent(s.color)) {
      const color = parseColor(s.color);
      if (color) {
        textNode.fills = [{
          type: 'SOLID',
          color: toFigmaRGB(color),
          opacity: color.a,
        }];
      }
    }

    // Letter spacing
    if (s.letterSpacing !== 0) {
      textNode.letterSpacing = { value: s.letterSpacing, unit: 'PIXELS' };
    }

    // Text decoration
    if (s.textDecoration.includes('underline')) {
      textNode.textDecoration = 'UNDERLINE';
    } else if (s.textDecoration.includes('line-through')) {
      textNode.textDecoration = 'STRIKETHROUGH';
    }

    // Text transform
    if (s.textTransform === 'uppercase') {
      textNode.textCase = 'UPPER';
    } else if (s.textTransform === 'lowercase') {
      textNode.textCase = 'LOWER';
    } else if (s.textTransform === 'capitalize') {
      textNode.textCase = 'TITLE';
    }
  }

  // Common properties for both single and mixed style text
  // Line height
  if (typeof s.lineHeight === 'number' && s.lineHeight > 0) {
    textNode.lineHeight = { value: s.lineHeight, unit: 'PIXELS' };
  }

  // Text alignment and sizing strategy
  const alignMap: Record<string, 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED'> = {
    left: 'LEFT',
    center: 'CENTER',
    right: 'RIGHT',
    justify: 'JUSTIFIED',
  };
  const textAlign = alignMap[s.textAlign] || 'LEFT';
  textNode.textAlignHorizontal = textAlign;

  // Determine sizing strategy based on text type and alignment
  const inlineTags = new Set([
    'text', 'span', 'a', 'strong', 'em', 'b', 'i', 'small', 'mark',
    'abbr', 'cite', 'code', 'kbd', 'samp', 'sub', 'sup', 'time', 'var',
    'label', 'button', 'q', 'dfn', 'data', 'ins', 'del', 's', 'u'
  ]);

  const isInlineElement = inlineTags.has(designNode.tag);
  const fontSize = s.fontSize || 14;
  const isSingleLine = designNode.height < fontSize * 2;
  const isNonLeftAligned = textAlign === 'CENTER' || textAlign === 'RIGHT' || textAlign === 'JUSTIFIED';

  const shouldNotWrap = (isInlineElement || isSingleLine) && !isNonLeftAligned;

  if (shouldNotWrap) {
    textNode.textAutoResize = 'WIDTH_AND_HEIGHT';
  } else {
    // Add a minimal buffer (1%) to text width as safety net for any remaining
    // font rendering differences between browser and Figma
    const TEXT_WIDTH_BUFFER = 1.01; // 1% buffer (reduced since we now use correct fonts)
    textNode.resize(
      Math.max(designNode.width * TEXT_WIDTH_BUFFER, 1),
      Math.max(designNode.height, 1)
    );
    textNode.textAutoResize = 'HEIGHT';
  }

  // Opacity
  textNode.opacity = s.opacity;

  // Text shadow - apply as DROP_SHADOW effect
  if (s.textShadow) {
    const shadowColor = parseColor(s.textShadow.color);
    if (shadowColor) {
      textNode.effects = [{
        type: 'DROP_SHADOW',
        color: { r: shadowColor.r, g: shadowColor.g, b: shadowColor.b, a: shadowColor.a },
        offset: { x: s.textShadow.offsetX, y: s.textShadow.offsetY },
        radius: s.textShadow.blur,
        spread: 0,
        visible: true,
        blendMode: 'NORMAL',
      }];
    }
  }

  return textNode;
}

/**
 * Build an Image node (placeholder for Phase 1)
 */
function buildImageNode(designNode: DesignNode): RectangleNode {
  const rect = figma.createRectangle();
  const s = designNode.styles;

  // Size
  rect.resize(
    Math.max(designNode.width, 1),
    Math.max(designNode.height, 1)
  );

  // Placeholder fill (gray)
  rect.fills = [{
    type: 'SOLID',
    color: { r: 0.9, g: 0.9, b: 0.9 },
  }];

  // Corner radius
  rect.topLeftRadius = s.borderTopLeftRadius || 0;
  rect.topRightRadius = s.borderTopRightRadius || 0;
  rect.bottomRightRadius = s.borderBottomRightRadius || 0;
  rect.bottomLeftRadius = s.borderBottomLeftRadius || 0;

  return rect;
}

/**
 * Recursively build Figma nodes from DesignNode tree
 */
async function buildNodeRecursive(
  designNode: DesignNode,
  parent: FrameNode,
  onProgress: () => void
): Promise<SceneNode | null> {
  if (!designNode.visible) return null;
  if (designNode.width <= 0 || designNode.height <= 0) return null;

  onProgress();

  let figmaNode: SceneNode;

  switch (designNode.type) {
    case 'text':
      figmaNode = await buildTextNode(designNode);
      break;

    case 'image':
      figmaNode = buildImageNode(designNode);
      break;

    case 'svg':
      // Phase 1: treat SVG as frame placeholder
      figmaNode = buildFrameNode(designNode);
      (figmaNode as FrameNode).fills = [{
        type: 'SOLID',
        color: { r: 0.85, g: 0.85, b: 0.85 },
      }];
      break;

    default:
      figmaNode = buildFrameNode(designNode);
      break;
  }

  // Position (relative to parent)
  figmaNode.x = designNode.relativeX;
  figmaNode.y = designNode.relativeY;

  // Name
  figmaNode.name = designNode.name;

  // Add to parent
  parent.appendChild(figmaNode);

  // Recursively process children (only for frames)
  if (figmaNode.type === 'FRAME' && designNode.children.length > 0) {
    for (const child of designNode.children) {
      await buildNodeRecursive(child, figmaNode, onProgress);
    }
  }

  return figmaNode;
}

/**
 * Main import function
 */
async function importCapture(
  capture: CaptureData,
  options: ImportOptions
): Promise<void> {
  const { designTree, viewport, title } = capture;

  sendProgress(0, 'Starting import...');

  // Create root frame
  const rootFrame = figma.createFrame();
  rootFrame.name = `📄 ${title}`;
  rootFrame.resize(viewport.width, capture.scroll.capturedHeight);

  // Apply body's background color to root frame
  const bodyFills = buildFills(designTree.styles);
  if (bodyFills.length > 0) {
    rootFrame.fills = bodyFills;
  } else {
    rootFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  }

  // Track progress
  let nodeCount = 0;
  const totalNodes = capture.stats.totalNodes;

  const onProgress = () => {
    nodeCount++;
    if (nodeCount % 20 === 0 || nodeCount === totalNodes) {
      const progress = Math.round((nodeCount / totalNodes) * 100);
      sendProgress(progress, `Creating nodes... ${nodeCount}/${totalNodes}`);
    }
  };

  // Build the tree
  sendProgress(5, 'Building design tree...');

  for (const child of designTree.children) {
    await buildNodeRecursive(child, rootFrame, onProgress);
  }

  // Position in viewport
  const viewportCenter = figma.viewport.center;
  rootFrame.x = viewportCenter.x - rootFrame.width / 2;
  rootFrame.y = viewportCenter.y - rootFrame.height / 2;

  // Zoom to fit
  figma.viewport.scrollAndZoomIntoView([rootFrame]);

  // Select the frame
  figma.currentPage.selection = [rootFrame];

  sendComplete(nodeCount);
  figma.notify(`✅ Imported ${nodeCount} layers from ${title}`);
}

// Plugin initialized
