# PRD: HTML to Design — 完整復刻版

## 產品概述

復刻 html.to.design 的完整功能。透過 Chrome Extension 在使用者瀏覽器中直接擷取網頁 DOM 結構與 computed styles，經由 Local Server 中轉，最終在 Figma Plugin 中重建為可編輯的設計稿。

**核心優勢**：完全在本地運行，不需要雲端服務，零延遲、零費用。

---

## 系統架構

```
┌────────────────────────────────────────────────────────────────────┐
│                       使用者的電腦                                  │
│                                                                    │
│  ┌─────────────────────────┐         ┌──────────────────────────┐  │
│  │     Chrome Browser       │         │    Figma Desktop App     │  │
│  │                         │         │                          │  │
│  │  ┌───────────────────┐  │         │  ┌────────────────────┐  │  │
│  │  │  Chrome Extension  │  │         │  │   Figma Plugin     │  │  │
│  │  │                   │  │         │  │                    │  │  │
│  │  │  Content Script   │  │         │  │  Plugin UI         │  │  │
│  │  │  ┌─────────────┐  │  │         │  │  ┌──────────────┐  │  │  │
│  │  │  │ DOM 遍歷     │  │  │         │  │  │ 擷取列表     │  │  │  │
│  │  │  │ Style 提取   │  │  │         │  │  │ 選項設定     │  │  │  │
│  │  │  │ Image 擷取   │  │  │         │  │  │ 進度顯示     │  │  │  │
│  │  │  │ SVG 提取     │  │  │         │  │  └──────┬───────┘  │  │  │
│  │  │  │ Font 偵測    │  │  │         │  │         │          │  │  │
│  │  │  │ Layout 分析  │  │  │         │  │  Main Thread       │  │  │
│  │  │  └──────┬──────┘  │  │         │  │  ┌──────┴───────┐  │  │  │
│  │  │         │         │  │         │  │  │ Frame Builder │  │  │  │
│  │  │  Popup UI        │  │         │  │  │ Text Builder  │  │  │  │
│  │  │  ┌─────────────┐  │  │         │  │  │ Image Builder │  │  │  │
│  │  │  │ 擷取按鈕    │  │  │         │  │  │ SVG Builder   │  │  │  │
│  │  │  │ Viewport 選擇│  │  │         │  │  │ AutoLayout    │  │  │  │
│  │  │  │ 選項設定    │  │  │         │  │  │ StyleMapper   │  │  │  │
│  │  │  └─────────────┘  │  │         │  │  └──────────────┘  │  │  │
│  │  └───────────────────┘  │         │  └────────────────────┘  │  │
│  └───────────┬─────────────┘         └────────────┬─────────────┘  │
│              │                                    │                │
│              │  POST /api/capture                  │                │
│              │  (上傳擷取資料)                      │                │
│              ▼                                    │                │
│  ┌───────────────────────────────────┐            │                │
│  │       Local Server (Node.js)      │            │                │
│  │       http://localhost:3333       │            │                │
│  │                                   │◄───────────┘                │
│  │  - 接收 Extension 擷取資料        │  GET /api/captures          │
│  │  - 暫存於記憶體                   │  GET /api/captures/:id      │
│  │  - 提供給 Plugin 讀取            │  GET /api/captures/:id/image │
│  │  - 圖片代理下載                   │  POST /api/proxy-image      │
│  │  - WebSocket 即時通知             │  WS /ws                     │
│  │                                   │                             │
│  └───────────────────────────────────┘                             │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

### 資料流

```
1. 使用者瀏覽目標網頁
2. 點擊 Chrome Extension 按鈕 → 觸發 Content Script
3. Content Script 遍歷 DOM，提取完整的 DesignTree
4. Extension 將 DesignTree 壓縮後 POST 到 Local Server
5. Local Server 儲存資料，透過 WebSocket 通知 Figma Plugin
6. Figma Plugin 從 Local Server 拉取 DesignTree
7. Plugin Main Thread 遞迴建立 Figma 節點
8. 完成，使用者在 Figma 中看到設計稿
```

---

## 專案結構

```
html-to-design/
├── server/                              # Local Server
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                     # Express + WebSocket server
│       ├── routes/
│       │   ├── capture.ts               # 擷取資料 CRUD
│       │   └── proxy.ts                 # 圖片代理
│       ├── store/
│       │   └── captureStore.ts          # 記憶體內資料儲存
│       ├── types/
│       │   └── index.ts                 # 共用型別
│       └── utils/
│           └── compression.ts           # 資料壓縮/解壓
│
├── extension/                           # Chrome Extension (Manifest V3)
│   ├── manifest.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── webpack.config.js               # 或 vite.config.ts
│   └── src/
│       ├── background/
│       │   └── service-worker.ts        # Extension service worker
│       ├── content/
│       │   ├── index.ts                 # Content script 進入點
│       │   ├── domWalker.ts             # DOM 遍歷引擎
│       │   ├── styleExtractor.ts        # Computed style 提取
│       │   ├── imageCapture.ts          # 圖片擷取 (→ base64)
│       │   ├── svgCapture.ts            # SVG 提取
│       │   ├── fontDetector.ts          # 使用中的字體偵測
│       │   ├── layoutAnalyzer.ts        # Flex/Grid → Auto Layout 分析
│       │   ├── pseudoElementCapture.ts  # ::before / ::after 擷取
│       │   └── componentDetector.ts     # 重複元素偵測
│       ├── popup/
│       │   ├── popup.html
│       │   ├── popup.tsx                # Extension Popup UI (React)
│       │   └── popup.css
│       ├── shared/
│       │   ├── types.ts                 # DesignNode 型別
│       │   └── constants.ts             # 設定常數
│       └── utils/
│           ├── colorParser.ts           # CSS 顏色解析
│           ├── boxShadowParser.ts       # box-shadow 解析
│           ├── gradientParser.ts        # gradient 解析
│           └── compressor.ts            # 資料壓縮 (lz-string)
│
├── plugin/                              # Figma Plugin
│   ├── manifest.json
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── code.ts                      # Main thread 進入點
│       ├── ui.tsx                       # Plugin UI (React)
│       ├── ui.css
│       ├── builders/
│       │   ├── nodeBuilder.ts           # 統一節點建立入口
│       │   ├── frameBuilder.ts          # Frame 建立 + 樣式
│       │   ├── textBuilder.ts           # Text 建立 + 字體處理
│       │   ├── imageBuilder.ts          # Image fill 建立
│       │   ├── svgBuilder.ts            # SVG → Figma vector
│       │   ├── autoLayoutBuilder.ts     # Auto Layout 設定
│       │   └── componentBuilder.ts      # Component / Instance 建立
│       ├── mappers/
│       │   ├── styleMapper.ts           # CSS → Figma 樣式映射
│       │   ├── colorMapper.ts           # CSS 顏色 → Figma Color
│       │   ├── effectMapper.ts          # box-shadow → Figma Effect
│       │   ├── gradientMapper.ts        # CSS gradient → Figma GradientPaint
│       │   └── fontMapper.ts            # CSS font → Figma font loading
│       ├── services/
│       │   ├── apiClient.ts             # 與 Local Server 通訊
│       │   └── wsClient.ts             # WebSocket 連線
│       ├── types/
│       │   └── messages.ts
│       └── utils/
│           └── naming.ts                # 節點智慧命名
│
├── shared/                              # 三方共用型別
│   └── types/
│       ├── designNode.ts                # DesignNode 完整型別定義
│       └── api.ts                       # API 請求/回應型別
│
├── scripts/
│   ├── dev.sh                           # 一鍵啟動開發環境
│   └── install.sh                       # 一鍵安裝全部依賴
│
├── README.md
└── .gitignore
```

---

## Part 1: 共用型別定義 (`shared/types/designNode.ts`)

這是整個系統最重要的檔案，Chrome Extension 產出、Local Server 中轉、Figma Plugin 消費的資料結構。

```typescript
// ============================================================
// DesignNode — 描述一個 UI 元素的完整視覺資訊
// ============================================================

export interface DesignNode {
  // === 識別 ===
  id: string;                          // 唯一 ID (生成 uuid 或用 DOM path)
  name: string;                        // 節點名稱 (用於 Figma 圖層命名)
  tag: string;                         // 原始 HTML tag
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
  isClipped: boolean;                  // 父元素 overflow:hidden 導致被裁切

  // === 文字 ===
  textContent?: string;
  textSegments?: TextSegment[];        // 同一個文字節點內不同樣式的片段

  // === 圖片 ===
  imageData?: string;                  // base64 (小圖直接內嵌)
  imageUrl?: string;                   // 原始 URL (大圖由 server 代理下載)
  imageMimeType?: string;

  // === SVG ===
  svgContent?: string;                 // 完整的 SVG markup

  // === 樣式 ===
  styles: NodeStyles;

  // === 佈局資訊 (用於 Auto Layout 推斷) ===
  layout?: LayoutInfo;

  // === Pseudo Elements ===
  pseudoBefore?: PseudoElement | null;
  pseudoAfter?: PseudoElement | null;

  // === Component 偵測 ===
  componentHash?: string;              // 結構 hash，相同 hash 的節點視為同一個 component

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
    fontStyle: string;                 // normal | italic
    color: string;
    textDecoration: string;            // none | underline | line-through
    letterSpacing: number;
    lineHeight: number | 'normal';
    textTransform: string;             // none | uppercase | lowercase | capitalize
  };
  href?: string;                       // 如果是連結
}

// ============================================================
// NodeStyles — 元素的完整視覺樣式
// ============================================================

export interface NodeStyles {
  // --- 背景 ---
  backgroundColor: string | null;      // rgba(r,g,b,a) 或 null
  backgroundGradient?: GradientData | null;
  backgroundImage?: string | null;     // background-image URL

  // --- 文字 ---
  color: string | null;
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
  fontStyle: string;                   // normal | italic | oblique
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
  filter: string | null;               // blur, brightness 等
  backdropFilter: string | null;       // backdrop-blur 等
  mixBlendMode: string;

  // --- 溢出 ---
  overflowX: string;
  overflowY: string;

  // --- Transform ---
  transform: string | null;            // matrix(...) 字串
  transformOrigin: string;

  // --- 其他 ---
  cursor: string;
  pointerEvents: string;
  zIndex: number | 'auto';
  position: string;
  display: string;
  objectFit: string;                   // cover | contain | fill (用於 img)
}

// ============================================================
// Layout — Flexbox / Grid 資訊 (用於 Auto Layout)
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

  // Grid (基本支援)
  gridTemplateColumns?: string;
  gridTemplateRows?: string;

  // 子元素在 flex 中的屬性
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
  color: string;                       // rgba 格式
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
  angle?: number;                      // linear gradient 角度 (deg)
  stops: GradientStop[];
  position?: string;                   // radial gradient 位置
}

export interface GradientStop {
  color: string;                       // rgba 格式
  position: number;                    // 0-1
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
  id: string;                          // 擷取的唯一 ID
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
    capturedHeight: number;            // visible 或 full
  };
  screenshot?: string;                 // base64 PNG 截圖
  designTree: DesignNode;
  fonts: FontInfo[];                   // 頁面使用的字體清單
  stats: {
    totalNodes: number;
    totalImages: number;
    totalTextNodes: number;
    captureTime: number;               // ms
    dataSize: number;                  // bytes (壓縮前)
  };
}

export interface FontInfo {
  family: string;
  weights: string[];                   // ["400", "700", ...]
  styles: string[];                    // ["normal", "italic"]
  source: 'system' | 'google' | 'custom' | 'unknown';
  url?: string;                        // @font-face src URL
}
```

---

## Part 2: Chrome Extension

### manifest.json (Manifest V3)

```json
{
  "manifest_version": 3,
  "name": "HTML to Design Capture",
  "version": "1.0.0",
  "description": "Capture any webpage and convert it to Figma design",
  "permissions": [
    "activeTab",
    "scripting",
    "storage"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png"
    }
  },
  "background": {
    "service_worker": "service-worker.js",
    "type": "module"
  },
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

### Popup UI

Extension 的 Popup 介面，使用者點擊 Extension icon 時顯示。

#### 功能元素

1. **頁面預覽**: 顯示當前頁面的 title 和 favicon
2. **擷取範圍選擇**:
   - Visible area（可視區域）
   - Full page（完整頁面，自動捲動擷取）
   - Selected element（使用者點選特定元素，只擷取該元素及其子樹）
3. **Viewport 模擬** (可選):
   - 使用當前視窗大小（預設）
   - Desktop 1440×900
   - Tablet 768×1024
   - Mobile 375×812
   - Custom 自訂
4. **選項**:
   - ☑ Include images（預設開啟）
   - ☑ Include SVGs（預設開啟）
   - ☑ Detect Auto Layout（預設開啟）
   - ☑ Detect Components（預設關閉，耗時）
   - ☑ Capture pseudo-elements（預設開啟）
   - Max depth: 20（下拉選單，5-30）
   - Max nodes: 3000（下拉選單）
5. **Capture 按鈕**: 主要 CTA
6. **狀態顯示**: 擷取進度 (Capturing DOM... → Extracting styles... → Processing images... → Sending to server...)
7. **Server 狀態指示燈**: 綠色/紅色，顯示 Local Server 是否在線
8. **歷史擷取列表**: 顯示最近 5 次擷取，可重新傳送

### Content Script — DOM 遍歷引擎 (`domWalker.ts`)

這是整個系統最核心的模組，負責遞迴遍歷 DOM 並建立 DesignTree。

#### 遍歷邏輯

```
function walkDOM(element, parentNode, depth, options):
  1. 檢查是否應該跳過此元素
  2. 取得 boundingClientRect
  3. 判斷 NodeType
  4. 提取 computed styles
  5. 提取 layout 資訊
  6. 處理特殊元素 (img, svg, input, video, iframe)
  7. 處理 pseudo-elements
  8. 生成節點名稱
  9. 遞迴處理 children
  10. 計算 componentHash
  11. 回傳 DesignNode
```

#### 跳過規則

以下元素在遍歷時應該跳過：

```typescript
const SKIP_TAGS = new Set([
  'script', 'style', 'noscript', 'meta', 'link', 'head',
  'br', 'wbr', 'template', 'slot',
]);

function shouldSkip(el: Element, computedStyle: CSSStyleDeclaration): boolean {
  // 跳過特定標籤
  if (SKIP_TAGS.has(el.tagName.toLowerCase())) return true;

  // 跳過不可見元素
  if (computedStyle.display === 'none') return true;
  if (computedStyle.visibility === 'hidden' && el.children.length === 0) return true;

  // 跳過零尺寸元素 (但保留有 overflow 的)
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0 &&
      computedStyle.overflow === 'visible') return true;

  // 跳過 aria-hidden 的裝飾性元素 (可選)
  if (el.getAttribute('aria-hidden') === 'true' &&
      !el.querySelector('img, svg')) return true;

  return false;
}
```

#### 文字節點處理

```typescript
function processTextNode(el: Element): { type: 'text', textSegments: TextSegment[] } | null {
  const childNodes = Array.from(el.childNodes);
  const textNodes = childNodes.filter(n =>
    n.nodeType === Node.TEXT_NODE && n.textContent?.trim()
  );

  // 如果元素只有文字子節點 (沒有其他元素子節點)
  // 或者元素是 inline 元素且包含文字
  if (textNodes.length > 0) {
    // 檢查是否有混合樣式 (例如 <p>normal <strong>bold</strong> normal</p>)
    const hasInlineChildren = childNodes.some(n =>
      n.nodeType === Node.ELEMENT_NODE &&
      getComputedStyle(n as Element).display.includes('inline')
    );

    if (hasInlineChildren) {
      // 提取各片段的樣式
      return buildTextSegments(el);
    } else if (el.children.length === 0) {
      // 純文字節點
      return buildSingleTextNode(el);
    }
  }
  return null;
}
```

#### 圖片擷取 (`imageCapture.ts`)

```typescript
async function captureImage(img: HTMLImageElement): Promise<{
  imageData?: string;
  imageUrl?: string;
  imageMimeType?: string;
}> {
  const MAX_INLINE_SIZE = 100 * 1024; // 100KB 以下直接 base64 內嵌

  try {
    // 方法 1: 用 canvas 轉 base64
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];

    if (base64.length < MAX_INLINE_SIZE) {
      return {
        imageData: base64,
        imageMimeType: 'image/png'
      };
    } else {
      // 大圖只存 URL，由 Local Server 代理下載
      return {
        imageUrl: img.src,
        imageMimeType: 'image/png'
      };
    }
  } catch (e) {
    // 跨域圖片無法用 canvas，只存 URL
    return {
      imageUrl: img.src,
      imageMimeType: guessImageMime(img.src)
    };
  }
}

// background-image 處理
function captureBackgroundImage(el: Element, computedStyle: CSSStyleDeclaration): string | null {
  const bgImage = computedStyle.backgroundImage;
  if (bgImage === 'none') return null;

  // 如果是 gradient，保留原始字串 (由 gradientParser 另外處理)
  if (bgImage.startsWith('linear-gradient') ||
      bgImage.startsWith('radial-gradient') ||
      bgImage.startsWith('conic-gradient')) {
    return null; // gradient 走另一條路
  }

  // 提取 url(...)
  const urlMatch = bgImage.match(/url\(["']?(.*?)["']?\)/);
  if (urlMatch) {
    return urlMatch[1];
  }

  return null;
}
```

#### SVG 擷取 (`svgCapture.ts`)

```typescript
function captureSVG(svgEl: SVGElement): string {
  // 複製 SVG，避免修改原始 DOM
  const clone = svgEl.cloneNode(true) as SVGElement;

  // 確保有 viewBox
  if (!clone.getAttribute('viewBox')) {
    const bbox = svgEl.getBBox();
    clone.setAttribute('viewBox', `${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`);
  }

  // 內聯所有 computed styles (因為 Figma 不會有外部 CSS)
  inlineSVGStyles(clone);

  // 移除不需要的屬性
  clone.removeAttribute('class');
  clone.removeAttribute('id');

  return new XMLSerializer().serializeToString(clone);
}

function inlineSVGStyles(svgEl: SVGElement) {
  const elements = svgEl.querySelectorAll('*');
  elements.forEach(el => {
    const computed = getComputedStyle(el);
    const important = ['fill', 'stroke', 'stroke-width', 'opacity', 'font-size', 'font-family'];
    important.forEach(prop => {
      const value = computed.getPropertyValue(prop);
      if (value && value !== 'none') {
        (el as HTMLElement).style.setProperty(prop, value);
      }
    });
  });
}
```

#### Layout 分析 (`layoutAnalyzer.ts`)

分析 Flexbox / CSS Grid 以轉換為 Figma Auto Layout。

```typescript
function analyzeLayout(el: Element, computedStyle: CSSStyleDeclaration): LayoutInfo | undefined {
  const display = computedStyle.display;

  if (display === 'flex' || display === 'inline-flex') {
    return {
      display: display,
      flexDirection: computedStyle.flexDirection as any,
      flexWrap: computedStyle.flexWrap as any,
      justifyContent: computedStyle.justifyContent,
      alignItems: computedStyle.alignItems,
      alignContent: computedStyle.alignContent,
      gap: parseFloat(computedStyle.gap) || 0,
      rowGap: parseFloat(computedStyle.rowGap) || 0,
      columnGap: parseFloat(computedStyle.columnGap) || 0,
    };
  }

  if (display === 'grid' || display === 'inline-grid') {
    return {
      display: display,
      gridTemplateColumns: computedStyle.gridTemplateColumns,
      gridTemplateRows: computedStyle.gridTemplateRows,
      gap: parseFloat(computedStyle.gap) || 0,
      rowGap: parseFloat(computedStyle.rowGap) || 0,
      columnGap: parseFloat(computedStyle.columnGap) || 0,
      justifyContent: computedStyle.justifyContent,
      alignItems: computedStyle.alignItems,
    };
  }

  // 對於 block 元素，分析子元素排列方式
  // 如果所有子元素都是垂直堆疊，可以推斷為 vertical Auto Layout
  if (display === 'block' || display === 'inline-block') {
    const children = Array.from(el.children);
    if (children.length >= 2) {
      const isVerticalStack = analyzeVerticalStack(children);
      if (isVerticalStack) {
        return {
          display: 'flex',
          flexDirection: 'column',
          gap: isVerticalStack.gap,
          alignItems: isVerticalStack.alignItems,
        };
      }
    }
  }

  return undefined;
}

// 分析子元素是否構成垂直堆疊
function analyzeVerticalStack(children: Element[]): { gap: number; alignItems: string } | null {
  const rects = children.map(c => c.getBoundingClientRect());

  // 檢查所有子元素是否垂直排列 (每個元素的 top > 前一個的 bottom)
  for (let i = 1; i < rects.length; i++) {
    if (rects[i].top < rects[i - 1].bottom - 1) { // 1px 容差
      return null;
    }
  }

  // 計算間距 (取中位數)
  const gaps = [];
  for (let i = 1; i < rects.length; i++) {
    gaps.push(Math.round(rects[i].top - rects[i - 1].bottom));
  }
  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const medianGap = sortedGaps[Math.floor(sortedGaps.length / 2)];

  // 分析水平對齊
  const parentRect = children[0].parentElement!.getBoundingClientRect();
  const allLeft = rects.every(r => Math.abs(r.left - rects[0].left) < 2);
  const allCenter = rects.every(r =>
    Math.abs((r.left + r.width / 2) - (parentRect.left + parentRect.width / 2)) < 2
  );
  const allRight = rects.every(r =>
    Math.abs(r.right - rects[0].right) < 2
  );

  let alignItems = 'flex-start';
  if (allCenter) alignItems = 'center';
  else if (allRight) alignItems = 'flex-end';
  else if (rects.every(r => Math.abs(r.width - parentRect.width) < 2)) alignItems = 'stretch';

  return { gap: Math.max(0, medianGap), alignItems };
}
```

#### Pseudo Element 擷取 (`pseudoElementCapture.ts`)

```typescript
function capturePseudoElement(
  el: Element,
  pseudo: '::before' | '::after'
): PseudoElement | null {
  const computed = getComputedStyle(el, pseudo);
  const content = computed.content;

  // content: none 或 content: "" 表示沒有 pseudo element
  if (!content || content === 'none' || content === 'normal' || content === '""') {
    return null;
  }

  // 提取實際內容 (移除外層引號)
  const textContent = content.replace(/^["']|["']$/g, '');

  return {
    content: textContent,
    styles: extractStyles(computed),
    width: parseFloat(computed.width) || 0,
    height: parseFloat(computed.height) || 0,
  };
}
```

#### Component 偵測 (`componentDetector.ts`)

偵測頁面中重複出現的元素結構，標記為同一個 component。

```typescript
function detectComponents(rootNode: DesignNode): void {
  const hashMap = new Map<string, DesignNode[]>();

  // 遞迴遍歷，為每個節點計算結構 hash
  function computeHash(node: DesignNode): string {
    // Hash 基於: tag + children 數量 + children 的 tag 排列 + 大致尺寸範圍
    const sizeCategory = `${Math.round(node.width / 50)}x${Math.round(node.height / 50)}`;
    const childTags = node.children.map(c => c.tag).join(',');
    const structure = `${node.tag}|${node.children.length}|${childTags}|${sizeCategory}`;

    // 用遞迴 hash 包含子結構
    const childHashes = node.children.map(c => computeHash(c)).join(';');
    const fullHash = simpleHash(structure + '||' + childHashes);

    node.componentHash = fullHash;

    if (!hashMap.has(fullHash)) {
      hashMap.set(fullHash, []);
    }
    hashMap.get(fullHash)!.push(node);

    return fullHash;
  }

  computeHash(rootNode);

  // 只保留出現 2 次以上的 hash (才算 component)
  // 並且深度 >= 2 (太淺的不算，例如每個 div 都一樣)
  for (const [hash, nodes] of hashMap) {
    if (nodes.length < 2 || nodes[0].children.length < 1) {
      nodes.forEach(n => delete n.componentHash);
    }
  }
}
```

#### 節點命名 (`name` 欄位生成)

```typescript
function generateNodeName(el: Element): string {
  const tag = el.tagName.toLowerCase();

  // 優先使用有意義的屬性
  const id = el.id;
  if (id) return `#${id}`;

  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.substring(0, 30);

  // 使用有意義的 class name (過濾掉 utility classes)
  const classes = Array.from(el.classList).filter(c =>
    !isUtilityClass(c) && c.length > 2
  );
  if (classes.length > 0) return `.${classes[0]}`;

  // 語義化標籤
  const semanticNames: Record<string, string> = {
    nav: 'Navigation',
    header: 'Header',
    footer: 'Footer',
    main: 'Main Content',
    section: 'Section',
    article: 'Article',
    aside: 'Sidebar',
    form: 'Form',
    button: 'Button',
    a: 'Link',
    h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3',
    h4: 'Heading 4', h5: 'Heading 5', h6: 'Heading 6',
    p: 'Paragraph',
    ul: 'List', ol: 'Numbered List', li: 'List Item',
    img: 'Image',
    input: `Input (${el.getAttribute('type') || 'text'})`,
    textarea: 'Textarea',
    select: 'Select',
    table: 'Table',
    video: 'Video',
  };

  if (semanticNames[tag]) return semanticNames[tag];

  // Fallback
  return tag;
}

function isUtilityClass(className: string): boolean {
  // 常見 utility-first CSS 框架的 class pattern
  const patterns = [
    /^(w|h|m|p|mx|my|px|py|mt|mb|ml|mr|pt|pb|pl|pr)-/,  // Tailwind spacing
    /^(flex|grid|block|inline|hidden|relative|absolute|fixed|sticky)$/,
    /^(text|bg|border|rounded|shadow|opacity|z)-/,         // Tailwind utilities
    /^(col|row|gap|justify|items|self|place)-/,
    /^(sm|md|lg|xl|2xl):/,                                 // Responsive prefixes
    /^(hover|focus|active|disabled):/,                      // State prefixes
    /^css-/,                                                // CSS-in-JS
    /^[a-z]{1,2}[A-Z]/,                                   // CSS Modules hash
  ];
  return patterns.some(p => p.test(className));
}
```

### CSS 解析工具

#### `colorParser.ts`

```typescript
// 支援的格式:
// - rgb(r, g, b)
// - rgba(r, g, b, a)
// - #RGB, #RRGGBB, #RRGGBBAA
// - hsl(h, s%, l%), hsla(h, s%, l%, a)
// - named colors (red, blue, transparent, etc.)
// - color(display-p3 r g b) [轉換為 sRGB]

interface ParsedColor {
  r: number;   // 0-255
  g: number;   // 0-255
  b: number;   // 0-255
  a: number;   // 0-1
}

function parseColor(cssColor: string): ParsedColor | null
function isTransparent(cssColor: string): boolean
function colorToFigmaRGB(parsed: ParsedColor): { r: number; g: number; b: number } // 0-1 scale
function colorToFigmaRGBA(parsed: ParsedColor): { r: number; g: number; b: number; a: number }
```

#### `boxShadowParser.ts`

```typescript
// 解析 CSS box-shadow 字串為結構化資料
// 支援多重 shadow: "0 2px 4px rgba(0,0,0,.1), 0 8px 16px rgba(0,0,0,.1)"
function parseBoxShadow(cssBoxShadow: string): BoxShadowData[]
```

#### `gradientParser.ts`

```typescript
// 解析 CSS gradient 字串
// 支援:
// - linear-gradient(135deg, #667eea 0%, #764ba2 100%)
// - radial-gradient(circle at center, #fff 0%, #000 100%)
// - 多重 color stops
// - 百分比和絕對值
function parseGradient(cssGradient: string): GradientData | null
```

### Extension → Local Server 通訊

Extension 擷取完成後，將資料壓縮並發送到 Local Server：

```typescript
// extension/src/background/service-worker.ts

const SERVER_URL = 'http://localhost:3333';

async function sendCapture(captureData: CaptureData): Promise<void> {
  // 壓縮資料 (使用 lz-string 或 pako)
  const compressed = compress(JSON.stringify(captureData));

  const response = await fetch(`${SERVER_URL}/api/captures`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Capture-Id': captureData.id,
      'X-Original-Size': String(JSON.stringify(captureData).length),
    },
    body: compressed,
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
}

// 檢查 Server 是否在線
async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}
```

---

## Part 3: Local Server

### 技術規格

- **Runtime**: Node.js 20
- **Framework**: Express.js + ws (WebSocket)
- **Language**: TypeScript
- **儲存**: 記憶體 (Map)，不需要資料庫
- **埠號**: 3333 (可配置)

### API 端點

#### `GET /health`

```json
{ "status": "ok", "version": "1.0.0", "captures": 3 }
```

#### `POST /api/captures`

接收 Chrome Extension 的擷取資料。

- **Request**: 壓縮後的二進位資料 (application/octet-stream)
- **Headers**: `X-Capture-Id`, `X-Original-Size`
- **Response**: `{ "success": true, "id": "abc123" }`
- **Side effect**: 透過 WebSocket 廣播新擷取通知

#### `GET /api/captures`

列出所有已儲存的擷取。

```json
{
  "captures": [
    {
      "id": "abc123",
      "url": "https://example.com",
      "title": "Example",
      "timestamp": 1706900000000,
      "viewport": { "width": 1440, "height": 900 },
      "stats": { "totalNodes": 342, "totalImages": 15 },
      "screenshot": "data:image/png;base64,..." // 縮圖
    }
  ]
}
```

#### `GET /api/captures/:id`

取得完整的擷取資料（含 DesignTree）。

#### `GET /api/captures/:id/images/:imageIndex`

取得擷取中的特定圖片（base64 decoded → binary）。

#### `POST /api/proxy-image`

代理下載外部圖片（解決跨域問題）。

- **Request**: `{ "url": "https://example.com/image.png" }`
- **Response**: 圖片二進位資料 + Content-Type header

#### `DELETE /api/captures/:id`

刪除擷取。

#### `WS /ws`

WebSocket 連線，用於即時通知 Figma Plugin 有新擷取。

```json
// Server → Client 訊息
{ "type": "new-capture", "id": "abc123", "url": "https://example.com", "title": "Example" }
{ "type": "capture-deleted", "id": "abc123" }
```

### Server 實作重點

```typescript
// server/src/index.ts

import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { captureRouter } from './routes/capture';
import { proxyRouter } from './routes/proxy';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// CORS — 允許 Extension 和 Figma Plugin 存取
app.use(cors({
  origin: ['chrome-extension://*', 'https://*.figma.com', 'null', '*'],
  methods: ['GET', 'POST', 'DELETE'],
}));

app.use(express.raw({ type: 'application/octet-stream', limit: '50mb' }));
app.use(express.json({ limit: '50mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', captures: captureStore.size });
});

app.use('/api/captures', captureRouter(wss));
app.use('/api', proxyRouter);

const PORT = process.env.PORT || 3333;
server.listen(PORT, () => {
  console.log(`\n🚀 HTML to Design Server running at http://localhost:${PORT}`);
  console.log(`📡 WebSocket available at ws://localhost:${PORT}/ws\n`);
});
```

### 記憶體儲存

```typescript
// server/src/store/captureStore.ts

const captures = new Map<string, {
  data: CaptureData;
  compressedSize: number;
  receivedAt: number;
}>();

// 自動清理：超過 1 小時的擷取自動刪除
const MAX_AGE = 60 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [id, capture] of captures) {
    if (now - capture.receivedAt > MAX_AGE) {
      captures.delete(id);
    }
  }
}, 60 * 1000);

// 最多保留 20 筆
const MAX_CAPTURES = 20;
```

### 一鍵啟動

```bash
#!/bin/bash
# scripts/dev.sh — 一鍵啟動全部開發環境

echo "📦 Installing dependencies..."
(cd server && npm install) &
(cd extension && npm install) &
(cd plugin && npm install) &
wait

echo ""
echo "🚀 Starting Local Server..."
(cd server && npm run dev) &

echo "🔧 Building Extension (watch mode)..."
(cd extension && npm run watch) &

echo "🎨 Building Figma Plugin (watch mode)..."
(cd plugin && npm run watch) &

echo ""
echo "============================================"
echo "  ✅ All services started!"
echo ""
echo "  Server:     http://localhost:3333"
echo "  Extension:  Load from extension/dist in chrome://extensions"
echo "  Plugin:     Import manifest from plugin/manifest.json in Figma"
echo "============================================"

wait
```

---

## Part 4: Figma Plugin

### manifest.json

```json
{
  "name": "HTML to Design",
  "id": "html-to-design-local",
  "api": "1.0.0",
  "main": "code.js",
  "ui": "ui.html",
  "editorType": ["figma"],
  "networkAccess": {
    "allowedDomains": ["http://localhost:3333"],
    "reasoning": "Communicates with local server to receive captured webpage data"
  }
}
```

### Plugin UI

#### 介面佈局

1. **Server 狀態列**: 顯示與 Local Server 的連線狀態 (Connected / Disconnected)
2. **擷取列表**: 從 Server 拉取的擷取清單，每筆顯示:
   - 網頁截圖縮圖
   - 頁面 title
   - URL
   - 擷取時間
   - 節點數量
   - 「Import」按鈕
3. **即時通知**: WebSocket 連線，新擷取時自動出現在列表頂部
4. **Import 選項** (點擊 Import 後展開):
   - ☑ Apply Auto Layout（預設開啟）
   - ☑ Create Components for repeated elements（預設關閉）
   - ☑ Include screenshot as reference layer（預設開啟）
   - ☑ Flatten small decorative elements（預設關閉）
5. **進度區**: Import 過程的進度條 + 狀態文字
6. **設定**: Server URL 配置（預設 localhost:3333）

#### UI 尺寸

```
width: 400px
height: 600px
```

### Main Thread (`code.ts`)

#### 主流程

```typescript
figma.showUI(__html__, { width: 400, height: 600 });

figma.ui.onmessage = async (msg) => {
  switch (msg.type) {
    case 'import-capture':
      await importCapture(msg.captureData, msg.options);
      break;
    case 'cancel-import':
      cancelImport();
      break;
  }
};

async function importCapture(capture: CaptureData, options: ImportOptions) {
  const { designTree, screenshot, viewport, fonts } = capture;

  // Step 1: 預載入字體
  reportProgress('Loading fonts...', 0);
  await preloadFonts(fonts, designTree);

  // Step 2: 建立根 Frame
  const rootFrame = figma.createFrame();
  rootFrame.name = `📄 ${capture.title}`;
  rootFrame.resize(viewport.width, capture.scroll.capturedHeight);
  rootFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];

  // Step 3: 加入截圖參考層 (最底層)
  if (options.includeScreenshot && screenshot) {
    await addScreenshotLayer(rootFrame, screenshot, viewport);
  }

  // Step 4: 遞迴建立節點
  let nodeCount = 0;
  const totalNodes = capture.stats.totalNodes;

  await buildNodeRecursive(designTree, rootFrame, {
    options,
    onProgress: () => {
      nodeCount++;
      if (nodeCount % 30 === 0) {
        reportProgress(
          `Creating nodes... ${nodeCount}/${totalNodes}`,
          nodeCount / totalNodes
        );
      }
    }
  });

  // Step 5: 套用 Auto Layout (從葉節點到根節點)
  if (options.applyAutoLayout) {
    reportProgress('Applying Auto Layout...', 0.9);
    await applyAutoLayoutBottomUp(rootFrame);
  }

  // Step 6: 建立 Components
  if (options.createComponents) {
    reportProgress('Creating components...', 0.95);
    await createComponentsFromHash(rootFrame);
  }

  // Step 7: 聚焦
  figma.viewport.scrollAndZoomIntoView([rootFrame]);

  reportProgress('Done!', 1);
  figma.notify(`✅ Imported ${nodeCount} layers from ${capture.title}`);
}
```

#### 遞迴節點建立 (`nodeBuilder.ts`)

```typescript
async function buildNodeRecursive(
  designNode: DesignNode,
  parent: FrameNode | GroupNode,
  context: BuildContext
): Promise<SceneNode | null> {
  if (!designNode.visible) return null;
  if (designNode.width <= 0 || designNode.height <= 0) return null;

  context.onProgress();

  let figmaNode: SceneNode;

  switch (designNode.type) {
    case 'text':
      figmaNode = await buildTextNode(designNode, context);
      break;
    case 'image':
      figmaNode = await buildImageNode(designNode, context);
      break;
    case 'svg':
      figmaNode = buildSVGNode(designNode);
      break;
    default:
      figmaNode = buildFrameNode(designNode);
      break;
  }

  // 設定位置 (使用相對座標)
  figmaNode.x = designNode.relativeX;
  figmaNode.y = designNode.relativeY;

  // 設定名稱
  figmaNode.name = designNode.name;

  // 加入父節點
  parent.appendChild(figmaNode);

  // 如果是 Frame 且有子節點，遞迴處理
  if (figmaNode.type === 'FRAME' && designNode.children.length > 0) {
    for (const child of designNode.children) {
      await buildNodeRecursive(child, figmaNode as FrameNode, context);
    }
  }

  // 處理 pseudo-elements
  if (designNode.pseudoBefore && figmaNode.type === 'FRAME') {
    await buildPseudoElement(designNode.pseudoBefore, figmaNode as FrameNode, 'before');
  }
  if (designNode.pseudoAfter && figmaNode.type === 'FRAME') {
    await buildPseudoElement(designNode.pseudoAfter, figmaNode as FrameNode, 'after');
  }

  return figmaNode;
}
```

#### Frame 建立 (`frameBuilder.ts`)

```typescript
function buildFrameNode(designNode: DesignNode): FrameNode {
  const frame = figma.createFrame();
  const s = designNode.styles;

  // 尺寸
  frame.resize(
    Math.max(designNode.width, 0.01),
    Math.max(designNode.height, 0.01)
  );

  // 背景
  frame.fills = buildFills(s);

  // 邊框
  frame.strokes = buildStrokes(s);
  frame.strokeWeight = s.borderTopWidth || 0; // 簡化：取 top 的寬度
  // 如果四邊不同寬度
  if (s.borderTopWidth !== s.borderRightWidth ||
      s.borderTopWidth !== s.borderBottomWidth ||
      s.borderTopWidth !== s.borderLeftWidth) {
    frame.strokeTopWeight = s.borderTopWidth;
    frame.strokeRightWeight = s.borderRightWidth;
    frame.strokeBottomWeight = s.borderBottomWidth;
    frame.strokeLeftWeight = s.borderLeftWidth;
  }

  // 圓角
  frame.topLeftRadius = s.borderTopLeftRadius;
  frame.topRightRadius = s.borderTopRightRadius;
  frame.bottomRightRadius = s.borderBottomRightRadius;
  frame.bottomLeftRadius = s.borderBottomLeftRadius;

  // 效果 (陰影)
  frame.effects = buildEffects(s);

  // 透明度
  frame.opacity = s.opacity;

  // 裁切 (overflow: hidden)
  frame.clipsContent = (s.overflowX === 'hidden' || s.overflowY === 'hidden');

  // Blend mode
  frame.blendMode = mapBlendMode(s.mixBlendMode);

  return frame;
}
```

#### Text 建立 (`textBuilder.ts`)

```typescript
async function buildTextNode(designNode: DesignNode, context: BuildContext): Promise<TextNode> {
  const textNode = figma.createText();
  const s = designNode.styles;

  // 尺寸
  textNode.resize(
    Math.max(designNode.width, 1),
    Math.max(designNode.height, 1)
  );

  // 如果有多段落/多樣式 (textSegments)
  if (designNode.textSegments && designNode.textSegments.length > 0) {
    await buildMixedStyleText(textNode, designNode.textSegments, context);
  } else {
    // 單一樣式文字
    const fontName = await resolveFontName(s.fontFamily, s.fontWeight, s.fontStyle);
    await figma.loadFontAsync(fontName);

    textNode.fontName = fontName;
    textNode.characters = designNode.textContent || '';
    textNode.fontSize = s.fontSize;

    if (typeof s.lineHeight === 'number' && s.lineHeight > 0) {
      textNode.lineHeight = { value: s.lineHeight, unit: 'PIXELS' };
    }

    if (s.letterSpacing !== 0) {
      textNode.letterSpacing = { value: s.letterSpacing, unit: 'PIXELS' };
    }

    // 文字顏色
    const color = parseColor(s.color);
    if (color) {
      textNode.fills = [{ type: 'SOLID', color: colorToFigmaRGB(color), opacity: color.a }];
    }

    // 對齊
    textNode.textAlignHorizontal = mapTextAlign(s.textAlign);

    // 裝飾
    if (s.textDecoration === 'underline') {
      textNode.textDecoration = 'UNDERLINE';
    } else if (s.textDecoration === 'line-through') {
      textNode.textDecoration = 'STRIKETHROUGH';
    }

    // 大小寫轉換
    if (s.textTransform === 'uppercase') {
      textNode.textCase = 'UPPER';
    } else if (s.textTransform === 'lowercase') {
      textNode.textCase = 'LOWER';
    } else if (s.textTransform === 'capitalize') {
      textNode.textCase = 'TITLE';
    }
  }

  textNode.opacity = s.opacity;

  return textNode;
}

// 混合樣式文字
async function buildMixedStyleText(
  textNode: TextNode,
  segments: TextSegment[],
  context: BuildContext
): Promise<void> {
  // 先載入所有需要的字體
  const fontsNeeded = new Set<string>();
  for (const seg of segments) {
    const fontName = await resolveFontName(seg.styles.fontFamily, seg.styles.fontWeight, seg.styles.fontStyle);
    fontsNeeded.add(JSON.stringify(fontName));
  }
  for (const fontJson of fontsNeeded) {
    try {
      await figma.loadFontAsync(JSON.parse(fontJson));
    } catch {
      await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
    }
  }

  // 設定文字內容
  const fullText = segments.map(s => s.text).join('');
  textNode.characters = fullText;

  // 逐段套用樣式
  let offset = 0;
  for (const seg of segments) {
    const start = offset;
    const end = offset + seg.text.length;

    const fontName = await resolveFontName(
      seg.styles.fontFamily, seg.styles.fontWeight, seg.styles.fontStyle
    );

    try {
      textNode.setRangeFontName(start, end, fontName);
    } catch {
      textNode.setRangeFontName(start, end, { family: 'Inter', style: 'Regular' });
    }

    textNode.setRangeFontSize(start, end, seg.styles.fontSize);

    const color = parseColor(seg.styles.color);
    if (color) {
      textNode.setRangeFills(start, end, [
        { type: 'SOLID', color: colorToFigmaRGB(color), opacity: color.a }
      ]);
    }

    if (seg.styles.letterSpacing !== 0) {
      textNode.setRangeLetterSpacing(start, end, {
        value: seg.styles.letterSpacing, unit: 'PIXELS'
      });
    }

    offset = end;
  }
}
```

#### 字體映射 (`fontMapper.ts`)

```typescript
const WEIGHT_TO_STYLE: Record<string, string> = {
  '100': 'Thin',
  '200': 'Extra Light',
  '300': 'Light',
  '400': 'Regular',
  '500': 'Medium',
  '600': 'Semi Bold',
  '700': 'Bold',
  '800': 'Extra Bold',
  '900': 'Black',
};

const FONT_FAMILY_ALIASES: Record<string, string> = {
  '-apple-system': 'SF Pro Text',
  'BlinkMacSystemFont': 'SF Pro Text',
  'Segoe UI': 'Segoe UI',
  'system-ui': 'Inter',
  'sans-serif': 'Inter',
  'serif': 'Georgia',
  'monospace': 'Roboto Mono',
};

async function resolveFontName(
  fontFamily: string,
  fontWeight: string,
  fontStyle: string
): Promise<FontName> {
  // 解析 font-family 列表，取第一個可用的
  const families = fontFamily.split(',').map(f => f.trim().replace(/['"]/g, ''));

  for (const family of families) {
    const resolvedFamily = FONT_FAMILY_ALIASES[family] || family;
    const weightStyle = WEIGHT_TO_STYLE[fontWeight] || 'Regular';
    const style = fontStyle === 'italic'
      ? (weightStyle === 'Regular' ? 'Italic' : `${weightStyle} Italic`)
      : weightStyle;

    try {
      await figma.loadFontAsync({ family: resolvedFamily, style });
      return { family: resolvedFamily, style };
    } catch {
      // 嘗試只用 Regular
      try {
        await figma.loadFontAsync({ family: resolvedFamily, style: 'Regular' });
        return { family: resolvedFamily, style: 'Regular' };
      } catch {
        continue; // 嘗試下一個 font-family
      }
    }
  }

  // 最終 fallback
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  return { family: 'Inter', style: 'Regular' };
}
```

#### Image 建立 (`imageBuilder.ts`)

```typescript
async function buildImageNode(
  designNode: DesignNode,
  context: BuildContext
): Promise<RectangleNode> {
  const rect = figma.createRectangle();
  rect.resize(
    Math.max(designNode.width, 1),
    Math.max(designNode.height, 1)
  );

  // 圓角
  const s = designNode.styles;
  rect.topLeftRadius = s.borderTopLeftRadius;
  rect.topRightRadius = s.borderTopRightRadius;
  rect.bottomRightRadius = s.borderBottomRightRadius;
  rect.bottomLeftRadius = s.borderBottomLeftRadius;

  let imageBytes: Uint8Array | null = null;

  if (designNode.imageData) {
    // base64 → Uint8Array
    imageBytes = base64ToUint8Array(designNode.imageData);
  } else if (designNode.imageUrl) {
    // 透過 Local Server 代理下載
    imageBytes = await downloadImageViaProxy(designNode.imageUrl);
  }

  if (imageBytes) {
    const figmaImage = figma.createImage(imageBytes);
    rect.fills = [{
      type: 'IMAGE',
      imageHash: figmaImage.hash,
      scaleMode: mapObjectFit(s.objectFit),
    }];
  } else {
    // 圖片載入失敗，用灰色佔位
    rect.fills = [{ type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.9 } }];
    rect.name = `⚠️ Image (failed to load)`;
  }

  return rect;
}

function mapObjectFit(objectFit: string): 'FILL' | 'FIT' | 'CROP' | 'TILE' {
  switch (objectFit) {
    case 'cover': return 'FILL';
    case 'contain': return 'FIT';
    case 'fill': return 'CROP';
    default: return 'FILL';
  }
}
```

#### Auto Layout 建立 (`autoLayoutBuilder.ts`)

```typescript
// 從葉節點到根節點，由下往上套用 Auto Layout
async function applyAutoLayoutBottomUp(rootFrame: FrameNode): void {
  // 後序遍歷 (children first, then parent)
  function traverse(node: SceneNode): void {
    if (node.type === 'FRAME') {
      // 先處理子節點
      for (const child of [...node.children]) {
        traverse(child);
      }
      // 再處理自己
      tryApplyAutoLayout(node);
    }
  }

  traverse(rootFrame);
}

function tryApplyAutoLayout(frame: FrameNode): void {
  // 檢查這個 frame 對應的 DesignNode 是否有 layout 資訊
  const layoutInfo = getLayoutInfoForFrame(frame);
  if (!layoutInfo) return;

  const { display, flexDirection, gap, justifyContent, alignItems } = layoutInfo;

  if (display === 'flex' || display === 'inline-flex') {
    // 設定 Auto Layout
    frame.layoutMode = flexDirection === 'column' || flexDirection === 'column-reverse'
      ? 'VERTICAL' : 'HORIZONTAL';

    frame.primaryAxisSizingMode = 'AUTO';
    frame.counterAxisSizingMode = 'AUTO';

    // Gap
    frame.itemSpacing = gap || 0;

    // Padding
    frame.paddingTop = parseFloat(frame.name) || 0; // 需要從 designNode 取
    // ... 其他 padding

    // Primary axis alignment (justifyContent)
    frame.primaryAxisAlignItems = mapJustifyContent(justifyContent);

    // Counter axis alignment (alignItems)
    frame.counterAxisAlignItems = mapAlignItems(alignItems);
  }
}

function mapJustifyContent(value: string | undefined): 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN' {
  switch (value) {
    case 'flex-start':
    case 'start': return 'MIN';
    case 'center': return 'CENTER';
    case 'flex-end':
    case 'end': return 'MAX';
    case 'space-between': return 'SPACE_BETWEEN';
    default: return 'MIN';
  }
}

function mapAlignItems(value: string | undefined): 'MIN' | 'CENTER' | 'MAX' {
  switch (value) {
    case 'flex-start':
    case 'start': return 'MIN';
    case 'center': return 'CENTER';
    case 'flex-end':
    case 'end': return 'MAX';
    default: return 'MIN';
  }
}
```

#### 樣式映射 (`styleMapper.ts`)

```typescript
// 背景 → Fills
function buildFills(s: NodeStyles): Paint[] {
  const fills: Paint[] = [];

  if (s.backgroundGradient) {
    fills.push(buildGradientFill(s.backgroundGradient));
  } else if (s.backgroundColor && !isTransparent(s.backgroundColor)) {
    const color = parseColor(s.backgroundColor)!;
    fills.push({
      type: 'SOLID',
      color: colorToFigmaRGB(color),
      opacity: color.a,
    });
  }

  return fills;
}

// 邊框 → Strokes
function buildStrokes(s: NodeStyles): Paint[] {
  const borderColor = s.borderTopColor; // 簡化：取 top 的顏色
  if (!borderColor || s.borderTopWidth === 0 || s.borderTopStyle === 'none') {
    return [];
  }

  const color = parseColor(borderColor);
  if (!color) return [];

  return [{
    type: 'SOLID',
    color: colorToFigmaRGB(color),
    opacity: color.a,
  }];
}

// 陰影 → Effects
function buildEffects(s: NodeStyles): Effect[] {
  const effects: Effect[] = [];

  if (s.boxShadows) {
    for (const shadow of s.boxShadows) {
      const color = parseColor(shadow.color);
      if (!color) continue;

      effects.push({
        type: shadow.inset ? 'INNER_SHADOW' : 'DROP_SHADOW',
        color: { ...colorToFigmaRGB(color), a: color.a },
        offset: { x: shadow.offsetX, y: shadow.offsetY },
        radius: shadow.blur,
        spread: shadow.spread,
        visible: true,
        blendMode: 'NORMAL',
      });
    }
  }

  // backdrop-filter: blur → LAYER_BLUR
  if (s.backdropFilter) {
    const blurMatch = s.backdropFilter.match(/blur\((\d+(?:\.\d+)?)px\)/);
    if (blurMatch) {
      effects.push({
        type: 'LAYER_BLUR',
        radius: parseFloat(blurMatch[1]),
        visible: true,
      });
    }
  }

  return effects;
}

// Gradient → GradientPaint
function buildGradientFill(gradient: GradientData): GradientPaint {
  const stops = gradient.stops.map(stop => {
    const color = parseColor(stop.color)!;
    return {
      position: stop.position,
      color: { ...colorToFigmaRGB(color), a: color.a },
    };
  });

  if (gradient.type === 'linear') {
    const angle = (gradient.angle || 180) * (Math.PI / 180);
    return {
      type: 'GRADIENT_LINEAR',
      gradientStops: stops,
      gradientTransform: angleToGradientTransform(angle),
    };
  }

  if (gradient.type === 'radial') {
    return {
      type: 'GRADIENT_RADIAL',
      gradientStops: stops,
      gradientTransform: [[0.5, 0, 0.5], [0, 0.5, 0.5]],
    };
  }

  // Fallback to linear
  return {
    type: 'GRADIENT_LINEAR',
    gradientStops: stops,
    gradientTransform: [[1, 0, 0], [0, 1, 0]],
  };
}

// Blend mode 映射
function mapBlendMode(cssBlendMode: string): BlendMode {
  const map: Record<string, BlendMode> = {
    'normal': 'NORMAL',
    'multiply': 'MULTIPLY',
    'screen': 'SCREEN',
    'overlay': 'OVERLAY',
    'darken': 'DARKEN',
    'lighten': 'LIGHTEN',
    'color-dodge': 'COLOR_DODGE',
    'color-burn': 'COLOR_BURN',
    'hard-light': 'HARD_LIGHT',
    'soft-light': 'SOFT_LIGHT',
    'difference': 'DIFFERENCE',
    'exclusion': 'EXCLUSION',
    'hue': 'HUE',
    'saturation': 'SATURATION',
    'color': 'COLOR',
    'luminosity': 'LUMINOSITY',
  };
  return map[cssBlendMode] || 'NORMAL';
}
```

#### Component 建立 (`componentBuilder.ts`)

```typescript
// 將相同 componentHash 的節點轉為 Component + Instance
async function createComponentsFromHash(rootFrame: FrameNode): Promise<void> {
  const hashToNodes = new Map<string, SceneNode[]>();

  // 收集所有有 componentHash 的節點
  function collectNodes(node: SceneNode) {
    const hash = node.getPluginData('componentHash');
    if (hash) {
      if (!hashToNodes.has(hash)) hashToNodes.set(hash, []);
      hashToNodes.get(hash)!.push(node);
    }
    if ('children' in node) {
      for (const child of node.children) {
        collectNodes(child);
      }
    }
  }

  collectNodes(rootFrame);

  // 對每組重複節點：第一個轉為 Component，其餘轉為 Instance
  for (const [hash, nodes] of hashToNodes) {
    if (nodes.length < 2) continue;

    const master = nodes[0];
    if (master.type !== 'FRAME') continue;

    // 將第一個節點轉為 Component
    const component = figma.createComponent();
    component.name = `Component: ${master.name}`;
    component.resize(master.width, master.height);
    component.x = master.x;
    component.y = master.y;

    // 複製子節點到 Component
    for (const child of [...master.children]) {
      component.appendChild(child);
    }

    // 替換原始節點為 Component
    master.parent?.insertChild(
      master.parent.children.indexOf(master),
      component
    );
    master.remove();

    // 將其餘節點替換為 Instance
    for (let i = 1; i < nodes.length; i++) {
      const instance = component.createInstance();
      instance.x = nodes[i].x;
      instance.y = nodes[i].y;

      nodes[i].parent?.insertChild(
        nodes[i].parent!.children.indexOf(nodes[i]),
        instance
      );
      nodes[i].remove();
    }
  }
}
```

---

## 開發順序與 Milestone

### Phase 1: 基礎骨架 (2 天)

**目標**: 三個模組能互通，最小可用。

1. Local Server: Express server + health check + capture store + CORS
2. Chrome Extension: Manifest V3 + popup UI shell + 一個簡單的 content script (只抓 body 下一層)
3. Figma Plugin: UI shell + 連接 Server + 收到資料後建立一個 Frame

**驗收**: Extension 擷取 → Server 收到 → Plugin 列出 → 點 Import 在 Figma 出現一個有背景色的 Frame

### Phase 2: DOM 遍歷核心 (3 天)

**目標**: 完整的遞迴 DOM 遍歷 + 基礎樣式。

1. `domWalker.ts`: 完整遞迴遍歷 + 跳過邏輯 + 深度限制
2. `styleExtractor.ts`: 提取所有 computed styles → NodeStyles
3. `frameBuilder.ts`: 建立 Frame + 背景色 + 圓角 + 透明度
4. `textBuilder.ts`: 建立 Text + 字體大小 + 顏色 + 粗細
5. 節點命名

**驗收**: 擷取 https://example.com → 在 Figma 中看到完整的層級結構，文字可讀、背景色正確

### Phase 3: 完整樣式 (2 天)

**目標**: 所有 CSS 樣式都能正確映射到 Figma。

1. 邊框（顏色、寬度、各邊獨立）
2. Box shadow → Figma effects
3. Gradient → Figma gradient fills
4. Blend mode
5. Overflow hidden → clipsContent
6. backdrop-filter → layer blur
7. 混合樣式文字 (textSegments)
8. 文字裝飾 (underline, line-through, text-transform)

**驗收**: 擷取 stripe.com 或 linear.app 首頁，視覺結果與原網頁高度相似

### Phase 4: 圖片 + SVG (2 天)

1. 圖片擷取 (canvas → base64 + 跨域 URL fallback)
2. Server 圖片代理下載
3. Plugin 建立 image fill
4. background-image 處理
5. SVG 擷取 + `figma.createNodeFromSvg()`

**驗收**: 網頁中的圖片和 icon (SVG) 在 Figma 中正確顯示

### Phase 5: Auto Layout (2 天)

1. Layout 分析 (flex, grid, block stack 推斷)
2. Auto Layout builder
3. Padding 映射
4. Gap 映射
5. Alignment 映射 (justify-content, align-items)

**驗收**: Flex 佈局的網頁在 Figma 中使用 Auto Layout，調整內容時會正確 reflow

### Phase 6: 進階功能 (2 天)

1. Pseudo element 擷取與建立
2. Component 偵測與建立
3. 全頁面擷取 (自動捲動)
4. 選取特定元素擷取
5. Viewport 模擬

**驗收**: 完整功能可用，UX 流暢

### Phase 7: 打磨 (1 天)

1. 錯誤處理 + 邊界情況
2. 效能優化（大頁面）
3. UI 美化
4. README 文件

---

## 技術依賴

### Server

```json
{
  "dependencies": {
    "express": "^4.18.0",
    "cors": "^2.8.5",
    "ws": "^8.16.0",
    "uuid": "^9.0.0",
    "pako": "^2.1.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "tsx": "^4.7.0",
    "@types/express": "^4.17.0",
    "@types/cors": "^2.8.0",
    "@types/ws": "^8.5.0"
  }
}
```

### Extension

```json
{
  "dependencies": {
    "lz-string": "^1.5.0",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "webpack": "^5.90.0",
    "webpack-cli": "^5.1.0",
    "ts-loader": "^9.5.0",
    "copy-webpack-plugin": "^12.0.0",
    "@anthropic-ai/sdk": "latest"
  }
}
```

### Plugin

```json
{
  "dependencies": {
    "@create-figma-plugin/ui": "^3.0.0",
    "@create-figma-plugin/utilities": "^3.0.0",
    "preact": "^10.19.0"
  },
  "devDependencies": {
    "@create-figma-plugin/build": "^3.0.0",
    "@create-figma-plugin/tsconfig": "^3.0.0",
    "@figma/plugin-typings": "^1.90.0",
    "typescript": "^5.3.0"
  }
}
```