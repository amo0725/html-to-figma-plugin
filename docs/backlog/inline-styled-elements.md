# Feature: Inline Styled Elements (Inline Code Block)

## 狀態
- [ ] 待實作

## 問題描述

目前 `textSegments` 只支援純文字樣式（字體、顏色、粗細等），無法處理有**視覺容器樣式**的 inline 元素。

### 範例

```html
<p>Run <code style="background: #f3f4f6; padding: 2px 6px; border-radius: 4px;">npm install</code> to install.</p>
```

目前的行為：
- ✅ 文字 "npm install" 會被擷取
- ✅ 字體顏色、font-family 會被套用
- ❌ 背景色 `#f3f4f6` 會丟失
- ❌ padding `2px 6px` 會丟失
- ❌ 圓角 `4px` 會丟失

## 影響的元素

- `<code>` - inline code blocks
- `<mark>` - highlighted text
- `<kbd>` - keyboard shortcuts
- 任何有 `background`、`border`、`padding` 的 inline `<span>`

## 技術限制

Figma 的 Text 節點不支援：
- 單獨文字範圍的背景色
- 單獨文字範圍的 padding
- 單獨文字範圍的 border-radius

## 建議實作方案

### 方案 A：拆分為 Frame + Text 組合

將有視覺樣式的 inline 元素拆分出來，建立獨立的 Frame：

```
原始文字流：
"Run [npm install] to install."

Figma 結構：
Frame (Auto Layout - Horizontal)
├── Text "Run "
├── Frame (背景色 + padding + 圓角)
│   └── Text "npm install"
└── Text " to install."
```

**優點**：
- 視覺效果完整呈現
- 保留可編輯性

**缺點**：
- 結構複雜
- 需要精確計算 inline 元素位置
- 文字無法作為單一 Text 節點編輯

### 方案 B：擴展 TextSegment 型別

```typescript
export interface TextSegment {
  text: string;
  styles: {
    // 現有文字樣式...

    // 新增容器樣式
    backgroundColor?: string;
    paddingTop?: number;
    paddingRight?: number;
    paddingBottom?: number;
    paddingLeft?: number;
    borderRadius?: number;
  };
  href?: string;
}
```

然後在 Figma 中用方案 A 的方式呈現。

## 實作步驟

1. **Extension 端**
   - 修改 `textSegmentExtractor.ts`
   - 偵測 inline 元素是否有 `background`、`border`、`padding`
   - 擷取這些樣式到 `TextSegment`

2. **Plugin 端**
   - 修改 `buildMixedStyleText()` 函數
   - 當遇到有容器樣式的 segment 時，建立 Frame 包裹
   - 使用 Auto Layout 保持水平排列

3. **型別定義**
   - 更新 `shared/types/designNode.ts` 的 `TextSegment` 介面

## 優先級

低 - 屬於 Phase 7 (打磨) 或未來增強功能

## 相關檔案

- `extension/src/content/textSegmentExtractor.ts`
- `plugin/src/code.ts` (`buildMixedStyleText` 函數)
- `shared/types/designNode.ts`

## 參考

- [Figma Text API](https://www.figma.com/plugin-docs/api/TextNode/)
- [CSS inline elements](https://developer.mozilla.org/en-US/docs/Web/HTML/Inline_elements)
