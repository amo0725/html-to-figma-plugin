// Re-export shared types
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

export type {
  HealthResponse,
  CaptureListItem,
  CaptureListResponse,
  CreateCaptureResponse,
  GetCaptureResponse,
  DeleteCaptureResponse,
  ProxyImageRequest,
  WSMessage,
  WSNewCaptureMessage,
  WSCaptureDeletedMessage,
} from '../../../shared/types/api';

// Server-specific types
export interface StoredCapture {
  data: import('../../../shared/types/designNode').CaptureData;
  compressedSize: number;
  receivedAt: number;
}
