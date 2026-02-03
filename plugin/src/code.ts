import type { CaptureData, DesignNode, NodeStyles } from '../../shared/types/designNode';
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
 * Build fills from styles
 */
function buildFills(styles: NodeStyles): Paint[] {
  const fills: Paint[] = [];

  if (styles.backgroundColor && !isTransparent(styles.backgroundColor)) {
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

  // Clip content
  frame.clipsContent = s.overflowX === 'hidden' || s.overflowY === 'hidden';

  return frame;
}

/**
 * Build a Text node
 */
async function buildTextNode(designNode: DesignNode): Promise<TextNode> {
  const textNode = figma.createText();
  const s = designNode.styles;

  // Load default font first (required before setting characters)
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

  // Font weight - determine style before setting characters
  const fontWeight = s.fontWeight;
  let fontStyle = 'Regular';
  if (fontWeight === 'bold' || fontWeight === '700' || parseInt(fontWeight) >= 700) {
    fontStyle = 'Bold';
  } else if (fontWeight === '500' || fontWeight === '600') {
    fontStyle = 'Medium';
  }

  try {
    await figma.loadFontAsync({ family: 'Inter', style: fontStyle });
    textNode.fontName = { family: 'Inter', style: fontStyle };
  } catch {
    // Fallback to Regular (already loaded)
  }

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

  // Line height
  if (typeof s.lineHeight === 'number' && s.lineHeight > 0) {
    textNode.lineHeight = { value: s.lineHeight, unit: 'PIXELS' };
  }

  // Letter spacing
  if (s.letterSpacing !== 0) {
    textNode.letterSpacing = { value: s.letterSpacing, unit: 'PIXELS' };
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

  // Determine sizing strategy based on text type and alignment:
  //
  // Inline/short text elements should NOT wrap (font metrics differ between browsers):
  //   - Virtual text children (tag === 'text')
  //   - Inline elements (span, a, strong, em, etc.)
  //   - Single-line heuristic: height < fontSize * 2
  //
  // Block text elements that may contain multiple lines should preserve wrapping:
  //   - p, div, h1-h6, li, td, etc.
  //   - AND have sufficient height for multiple lines
  const inlineTags = new Set([
    'text', 'span', 'a', 'strong', 'em', 'b', 'i', 'small', 'mark',
    'abbr', 'cite', 'code', 'kbd', 'samp', 'sub', 'sup', 'time', 'var',
    'label', 'button', 'q', 'dfn', 'data', 'ins', 'del', 's', 'u'
  ]);

  const isInlineElement = inlineTags.has(designNode.tag);
  const fontSize = s.fontSize || 14;
  const isSingleLine = designNode.height < fontSize * 2;
  const isNonLeftAligned = textAlign === 'CENTER' || textAlign === 'RIGHT' || textAlign === 'JUSTIFIED';

  // Use WIDTH_AND_HEIGHT (no wrap) for:
  // - Inline elements (left-aligned)
  // - Single-line text (left-aligned)
  const shouldNotWrap = (isInlineElement || isSingleLine) && !isNonLeftAligned;

  if (shouldNotWrap) {
    // Short/inline text - don't wrap, let text expand naturally
    textNode.textAutoResize = 'WIDTH_AND_HEIGHT';
  } else {
    // Block text or center/right aligned - use fixed width for alignment/wrapping
    textNode.resize(
      Math.max(designNode.width, 1),
      Math.max(designNode.height, 1)
    );
    textNode.textAutoResize = 'HEIGHT';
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

  // Opacity
  textNode.opacity = s.opacity;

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

console.log('HTML to Design Plugin loaded');
