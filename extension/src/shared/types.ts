// Re-export from shared types
export type {
  DesignNode,
  NodeType,
  TextSegment,
  NodeStyles,
  LayoutInfo,
  BoxShadowData,
  TextShadowData,
  GradientData,
  GradientStop,
  PseudoElement,
  CaptureData,
  FontInfo,
} from '../../../shared/types/designNode';

// Extension-specific types
export interface CaptureOptions {
  includeImages: boolean;
  includeSVGs: boolean;
  detectAutoLayout: boolean;
  detectComponents: boolean;
  capturePseudoElements: boolean;
  maxDepth: number;
  maxNodes: number;
  captureMode: 'visible' | 'fullpage' | 'element';
  selectedElementSelector?: string;
}

export interface CaptureProgress {
  stage: 'idle' | 'traversing' | 'extracting' | 'processing' | 'sending' | 'done' | 'error';
  progress: number; // 0-100
  message: string;
  nodeCount?: number;
}

export interface ExtensionMessage {
  type: 'START_CAPTURE' | 'CAPTURE_PROGRESS' | 'CAPTURE_COMPLETE' | 'CAPTURE_ERROR' | 'CHECK_SERVER';
  options?: CaptureOptions;
  progress?: CaptureProgress;
  captureId?: string;
  error?: string;
}

export interface ServerStatus {
  online: boolean;
  version?: string;
  captureCount?: number;
}
