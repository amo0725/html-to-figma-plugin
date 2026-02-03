import type { CaptureData } from './designNode';

// ============================================================
// API Request/Response Types
// ============================================================

// Health Check
export interface HealthResponse {
  status: 'ok' | 'error';
  version: string;
  captures: number;
}

// Capture List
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

export interface CaptureListResponse {
  captures: CaptureListItem[];
}

// Create Capture
export interface CreateCaptureResponse {
  success: boolean;
  id: string;
  message?: string;
}

// Get Capture
export type GetCaptureResponse = CaptureData;

// Delete Capture
export interface DeleteCaptureResponse {
  success: boolean;
  message?: string;
}

// Proxy Image
export interface ProxyImageRequest {
  url: string;
}

// WebSocket Messages
export interface WSMessage {
  type: 'new-capture' | 'capture-deleted' | 'ping' | 'pong';
  id?: string;
  url?: string;
  title?: string;
  timestamp?: number;
}

export interface WSNewCaptureMessage {
  type: 'new-capture';
  id: string;
  url: string;
  title: string;
  timestamp: number;
}

export interface WSCaptureDeletedMessage {
  type: 'capture-deleted';
  id: string;
}
