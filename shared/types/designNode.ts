// ============================================================
// DesignNode — 描述一個 UI 元素的完整視覺資訊
// ============================================================

export interface DesignNode {
  // === 識別 ===
  id: string;
  name: string;
  tag: string;
  type: NodeType;

  // === 位置與尺寸 (px, 絕對座標, 相對於頁面左上角) ===
  x: number;
  y: number;
  width: number;
  height: number;

  // === 相對座標 (相對於父元素) ===
  relativeX: number;
  relativeY: number;

  // === 可見性 ===
  visible: boolean;
  isClipped: boolean;

  // === 文字 ===
  textContent?: string;
  textSegments?: TextSegment[];

  // === 圖片 ===
  imageData?: string;
  imageUrl?: string;
  imageMimeType?: string;

  // === SVG ===
  svgContent?: string;

  // === 樣式 ===
  styles: NodeStyles;

  // === 佈局資訊 ===
  layout?: LayoutInfo;

  // === Pseudo Elements ===
  pseudoBefore?: PseudoElement | null;
  pseudoAfter?: PseudoElement | null;

  // === Component 偵測 ===
  componentHash?: string;

  // === 子節點 ===
  children: DesignNode[];
}

export type NodeType = 'frame' | 'text' | 'image' | 'svg' | 'input' | 'video' | 'iframe';

// ============================================================
// TextSegment — 混合樣式文字的片段
// ============================================================

export interface TextSegment {
  text: string;
  styles: {
    fontFamily: string;
    fontSize: number;
    fontWeight: string;
    fontStyle: string;
    color: string;
    textDecoration: string;
    letterSpacing: number;
    lineHeight: number | 'normal';
    textTransform: string;
  };
  href?: string;
}

// ============================================================
// NodeStyles — 元素的完整視覺樣式
// ============================================================

export interface NodeStyles {
  // --- 背景 ---
  backgroundColor: string | null;
  backgroundGradient?: GradientData | null;
  backgroundImage?: string | null;

  // --- 文字 ---
  color: string | null;
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
  fontStyle: string;
  lineHeight: number | 'normal';
  letterSpacing: number;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  textDecoration: string;
  textTransform: string;
  whiteSpace: string;
  wordBreak: string;
  textOverflow: string;

  // --- 邊框 ---
  borderTopWidth: number;
  borderRightWidth: number;
  borderBottomWidth: number;
  borderLeftWidth: number;
  borderTopColor: string | null;
  borderRightColor: string | null;
  borderBottomColor: string | null;
  borderLeftColor: string | null;
  borderTopStyle: string;
  borderRightStyle: string;
  borderBottomStyle: string;
  borderLeftStyle: string;
  borderTopLeftRadius: number;
  borderTopRightRadius: number;
  borderBottomRightRadius: number;
  borderBottomLeftRadius: number;

  // --- 間距 ---
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;

  // --- 效果 ---
  opacity: number;
  boxShadows: BoxShadowData[] | null;
  textShadow: TextShadowData | null;
  filter: string | null;
  backdropFilter: string | null;
  mixBlendMode: string;

  // --- 溢出 ---
  overflowX: string;
  overflowY: string;

  // --- Transform ---
  transform: string | null;
  transformOrigin: string;

  // --- 其他 ---
  cursor: string;
  pointerEvents: string;
  zIndex: number | 'auto';
  position: string;
  display: string;
  objectFit: string;
}

// ============================================================
// Layout — Flexbox / Grid 資訊
// ============================================================

export interface LayoutInfo {
  display: 'flex' | 'grid' | 'inline-flex' | 'inline-grid' | 'block' | 'inline' | 'inline-block' | 'none' | string;

  // Flex
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  justifyContent?: string;
  alignItems?: string;
  alignContent?: string;
  gap?: number;
  rowGap?: number;
  columnGap?: number;

  // Grid
  gridTemplateColumns?: string;
  gridTemplateRows?: string;

  // 子元素 flex 屬性
  flexGrow?: number;
  flexShrink?: number;
  flexBasis?: string;
  alignSelf?: string;
}

// ============================================================
// 子型別
// ============================================================

export interface BoxShadowData {
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  color: string;
  inset: boolean;
}

export interface TextShadowData {
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
}

export interface GradientData {
  type: 'linear' | 'radial' | 'conic';
  angle?: number;
  stops: GradientStop[];
  position?: string;
}

export interface GradientStop {
  color: string;
  position: number;
}

export interface PseudoElement {
  content: string;
  styles: Partial<NodeStyles>;
  width: number;
  height: number;
}

// ============================================================
// Capture Metadata
// ============================================================

export interface CaptureData {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  timestamp: number;
  viewport: {
    width: number;
    height: number;
    devicePixelRatio: number;
  };
  scroll: {
    fullHeight: number;
    capturedHeight: number;
  };
  screenshot?: string;
  designTree: DesignNode;
  fonts: FontInfo[];
  stats: {
    totalNodes: number;
    totalImages: number;
    totalTextNodes: number;
    captureTime: number;
    dataSize: number;
  };
}

export interface FontInfo {
  family: string;
  weights: string[];
  styles: string[];
  source: 'system' | 'google' | 'custom' | 'unknown';
  url?: string;
}
