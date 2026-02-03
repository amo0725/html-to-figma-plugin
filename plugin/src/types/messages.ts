import type { CaptureData } from '../../../shared/types/designNode';

// Messages from UI to Main
export interface ImportCaptureMessage {
  type: 'import-capture';
  captureData: CaptureData;
  options: ImportOptions;
}

export interface CancelImportMessage {
  type: 'cancel-import';
}

export interface FetchCapturesMessage {
  type: 'fetch-captures';
}

export interface FetchCaptureDetailMessage {
  type: 'fetch-capture-detail';
  captureId: string;
}

export type UIToMainMessage =
  | ImportCaptureMessage
  | CancelImportMessage
  | FetchCapturesMessage
  | FetchCaptureDetailMessage;

// Messages from Main to UI
export interface ProgressMessage {
  type: 'progress';
  progress: number;
  message: string;
}

export interface ImportCompleteMessage {
  type: 'import-complete';
  nodeCount: number;
}

export interface ImportErrorMessage {
  type: 'import-error';
  error: string;
}

export interface CapturesListMessage {
  type: 'captures-list';
  captures: CaptureListItem[];
}

export interface CaptureDetailMessage {
  type: 'capture-detail';
  capture: CaptureData;
}

export type MainToUIMessage =
  | ProgressMessage
  | ImportCompleteMessage
  | ImportErrorMessage
  | CapturesListMessage
  | CaptureDetailMessage;

// Import Options
export interface ImportOptions {
  applyAutoLayout: boolean;
  createComponents: boolean;
  includeScreenshot: boolean;
  flattenDecorative: boolean;
}

// Capture List Item (summary)
export interface CaptureListItem {
  id: string;
  url: string;
  title: string;
  timestamp: number;
  viewport: {
    width: number;
    height: number;
  };
  stats: {
    totalNodes: number;
    totalImages: number;
  };
  screenshot?: string;
}
