import { v4 as uuidv4 } from 'uuid';
import type { DesignNode, NodeType } from '../../../shared/types/designNode';
import type { CaptureOptions } from '../shared/types';
import { extractStyles, extractLayoutInfo } from './styleExtractor';
import { SKIP_TAGS, SEMANTIC_NAMES } from '../shared/constants';
import { hasInlineChildren, extractTextSegments, isInlineOnlyContent } from './textSegmentExtractor';

/**
 * Statistics collected during DOM traversal
 */
export interface WalkStats {
  nodeCount: number;
  textCount: number;
  imageCount: number;
}

/**
 * Generate a short unique ID
 */
function generateId(): string {
  return uuidv4().substring(0, 8);
}

/**
 * Check if an element should be skipped during traversal
 */
export function shouldSkipElement(el: Element, computedStyle: CSSStyleDeclaration): boolean {
  const tag = el.tagName.toLowerCase();

  // Skip certain tags
  if (SKIP_TAGS.has(tag)) return true;

  // Skip display: none
  if (computedStyle.display === 'none') return true;

  // Skip invisible elements with no children
  if (computedStyle.visibility === 'hidden' && el.children.length === 0) return true;

  // Skip zero-size elements (unless they have overflow content)
  const rect = el.getBoundingClientRect();
  if (
    rect.width === 0 &&
    rect.height === 0 &&
    computedStyle.overflow === 'visible'
  ) {
    return true;
  }

  return false;
}

/**
 * Check if a class name is a utility class (Tailwind, etc.)
 */
function isUtilityClass(className: string): boolean {
  const patterns = [
    /^(w|h|m|p|mx|my|px|py|mt|mb|ml|mr|pt|pb|pl|pr)-/,
    /^(flex|grid|block|inline|hidden|relative|absolute|fixed|sticky)$/,
    /^(text|bg|border|rounded|shadow|opacity|z)-/,
    /^(col|row|gap|justify|items|self|place)-/,
    /^(sm|md|lg|xl|2xl):/,
    /^(hover|focus|active|disabled):/,
    /^css-/,
  ];
  return patterns.some((p) => p.test(className));
}

/**
 * Generate a meaningful name for a node
 */
export function generateNodeName(el: Element): string {
  const tag = el.tagName.toLowerCase();

  // Use ID if available
  if (el.id) return `#${el.id}`;

  // Use aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.substring(0, 30);

  // Use meaningful class name (filter utility classes)
  const classes = Array.from(el.classList).filter(
    (c) => c.length > 2 && !isUtilityClass(c)
  );
  if (classes.length > 0) return `.${classes[0]}`;

  // Use semantic name
  if (SEMANTIC_NAMES[tag]) return SEMANTIC_NAMES[tag];

  // For input, include type
  if (tag === 'input') {
    const type = el.getAttribute('type') || 'text';
    return `Input (${type})`;
  }

  return tag;
}

/**
 * Check if element has visual styles that require it to be a frame
 */
function hasVisualStyles(computedStyle: CSSStyleDeclaration): boolean {
  const hasBgColor = !!(computedStyle.backgroundColor &&
    computedStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
    computedStyle.backgroundColor !== 'transparent');
  const hasBorder = !!(computedStyle.borderTopWidth && parseFloat(computedStyle.borderTopWidth) > 0);
  const hasBoxShadow = !!(computedStyle.boxShadow && computedStyle.boxShadow !== 'none');
  const hasRadius = !!(computedStyle.borderRadius && parseFloat(computedStyle.borderRadius) > 0) ||
    !!(computedStyle.borderTopLeftRadius && parseFloat(computedStyle.borderTopLeftRadius) > 0);

  return hasBgColor || hasBorder || hasBoxShadow || hasRadius;
}

/**
 * Determine the NodeType based on element and its styles
 */
export function getNodeType(el: Element, computedStyle: CSSStyleDeclaration): NodeType {
  const tag = el.tagName.toLowerCase();

  if (tag === 'img') return 'image';
  if (tag === 'svg') return 'svg';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return 'input';
  if (tag === 'video') return 'video';
  if (tag === 'iframe') return 'iframe';

  // Check if it's a pure text container (no children)
  const hasOnlyText =
    el.children.length === 0 &&
    el.textContent?.trim() &&
    el.textContent.trim().length > 0;

  if (hasOnlyText) {
    // If it has visual styles, treat as frame with text child
    if (hasVisualStyles(computedStyle)) {
      return 'frame';
    }
    return 'text';
  }

  // Check if element contains only inline content (mixed style text)
  // e.g., <p>This is <strong>bold</strong> text</p>
  if (el.children.length > 0 && isInlineOnlyContent(el)) {
    // If it has visual styles, treat as frame with text child
    if (hasVisualStyles(computedStyle)) {
      return 'frame';
    }
    return 'text';
  }

  return 'frame';
}

/**
 * Recursively walk the DOM tree and build DesignNode structure
 */
export function walkDOM(
  el: Element,
  parentRect: DOMRect | null,
  depth: number,
  options: CaptureOptions,
  stats: WalkStats
): DesignNode | null {
  // Check depth and node limits
  if (depth > options.maxDepth || stats.nodeCount > options.maxNodes) {
    return null;
  }

  const computedStyle = getComputedStyle(el);

  // Check if should skip
  if (shouldSkipElement(el, computedStyle)) {
    return null;
  }

  stats.nodeCount++;

  const rect = el.getBoundingClientRect();
  const nodeType = getNodeType(el, computedStyle);

  if (nodeType === 'text') stats.textCount++;
  if (nodeType === 'image') stats.imageCount++;

  // Build the node
  const node: DesignNode = {
    id: generateId(),
    name: generateNodeName(el),
    tag: el.tagName.toLowerCase(),
    type: nodeType,
    x: rect.left + window.scrollX,
    y: rect.top + window.scrollY,
    width: rect.width,
    height: rect.height,
    relativeX: parentRect ? rect.left - parentRect.left : 0,
    relativeY: parentRect ? rect.top - parentRect.top : 0,
    visible: true,
    isClipped: false,
    styles: extractStyles(computedStyle),
    layout: options.detectAutoLayout ? extractLayoutInfo(computedStyle) : undefined,
    children: [],
  };

  // Handle text content for text nodes
  if (nodeType === 'text' && el.textContent) {
    node.textContent = el.textContent.trim();

    // Check for mixed inline styles (e.g., <p>normal <strong>bold</strong></p>)
    if (hasInlineChildren(el)) {
      const segments = extractTextSegments(el);
      if (segments.length > 1) {
        node.textSegments = segments;
      }
    }
  }

  // Handle images
  if (nodeType === 'image' && el instanceof HTMLImageElement) {
    node.imageUrl = el.src;
    // Note: naturalWidth/naturalHeight could be used for aspect ratio preservation
    // but Figma uses actual rendered dimensions, so we use the bounding rect instead
  }

  // Handle SVG
  if (nodeType === 'svg' && el instanceof SVGElement) {
    node.svgContent = el.outerHTML;
  }

  // Handle frame with text content (e.g., buttons, styled paragraphs)
  // Create a virtual text child node
  // This includes frames with no children OR frames with inline-only content that have visual styles
  const hasTextContent = el.textContent?.trim();
  const isFrameWithInlineContent = nodeType === 'frame' && hasTextContent &&
    (el.children.length === 0 || isInlineOnlyContent(el));

  if (isFrameWithInlineContent) {
    const textAlign = computedStyle.textAlign;
    const isNonLeftAligned = textAlign === 'center' || textAlign === 'right' || textAlign === 'justify';

    // For center/right/justify aligned text, use parent width so Figma can align properly
    // For left-aligned text, use Range API to get actual text dimensions
    let textWidth = rect.width;
    let textHeight = rect.height;
    let textRelativeX = 0;
    let textRelativeY = 0;

    const textNode = el.firstChild;
    if (textNode && textNode.nodeType === Node.TEXT_NODE) {
      try {
        const range = document.createRange();
        range.selectNodeContents(textNode);
        const rangeRect = range.getBoundingClientRect();
        if (rangeRect.width > 0 && rangeRect.height > 0) {
          if (isNonLeftAligned) {
            // For center/right/justify: use parent width, but get vertical position from Range
            textRelativeY = rangeRect.top - rect.top;
            textHeight = rangeRect.height;
          } else {
            // For left-aligned: use actual text dimensions and position
            textWidth = rangeRect.width;
            textHeight = rangeRect.height;
            textRelativeX = rangeRect.left - rect.left;
            textRelativeY = rangeRect.top - rect.top;
          }
        }
      } catch {
        // Fallback to default positioning
      }
    }

    const textChild: DesignNode = {
      id: generateId(),
      name: 'Text',
      tag: 'text',
      type: 'text',
      x: rect.left + textRelativeX + window.scrollX,
      y: rect.top + textRelativeY + window.scrollY,
      width: textWidth,
      height: textHeight,
      relativeX: textRelativeX,
      relativeY: textRelativeY,
      visible: true,
      isClipped: false,
      textContent: el.textContent.trim(),
      styles: extractStyles(computedStyle),
      children: [],
    };

    // Check for mixed inline styles in frame's text content
    if (hasInlineChildren(el)) {
      const segments = extractTextSegments(el);
      if (segments.length > 1) {
        textChild.textSegments = segments;
      }
    }

    stats.textCount++;
    node.children.push(textChild);
  }

  // Recursively process children
  // BUT skip if:
  // - This is a text node (content already captured in textContent/textSegments)
  // - This is a frame with inline-only content (content captured in virtual text child)
  const skipChildrenProcessing = nodeType === 'text' || isFrameWithInlineContent;

  if (!skipChildrenProcessing) {
    for (const child of Array.from(el.children)) {
      const childNode = walkDOM(child, rect, depth + 1, options, stats);
      if (childNode) {
        node.children.push(childNode);
      }
    }
  }

  return node;
}
