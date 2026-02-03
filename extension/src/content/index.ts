import { v4 as uuidv4 } from 'uuid';
import type { CaptureData } from '../../../shared/types/designNode';
import type { CaptureOptions, ExtensionMessage } from '../shared/types';
import { DEFAULT_CAPTURE_OPTIONS } from '../shared/constants';
import { walkDOM, WalkStats } from './domWalker';

let isCapturing = false;

/**
 * Get favicon URL
 */
function getFavicon(): string | undefined {
  const link = document.querySelector<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  return link?.href;
}

/**
 * Report progress to popup
 */
function reportProgress(
  stage: string,
  progress: number,
  message: string,
  nodeCount?: number
): void {
  chrome.runtime.sendMessage({
    type: 'CAPTURE_PROGRESS',
    progress: { stage, progress, message, nodeCount },
  } as ExtensionMessage);
}

/**
 * Main capture function
 */
async function capture(options: CaptureOptions): Promise<CaptureData> {
  const startTime = performance.now();
  const stats: WalkStats = { nodeCount: 0, textCount: 0, imageCount: 0 };

  // Start from body
  const body = document.body;
  const designTree = walkDOM(body, null, 0, options, stats);

  if (!designTree) {
    throw new Error('Failed to capture DOM tree');
  }

  const endTime = performance.now();
  const captureTime = Math.round(endTime - startTime);

  const captureData: CaptureData = {
    id: uuidv4(),
    url: window.location.href,
    title: document.title || 'Untitled',
    favicon: getFavicon(),
    timestamp: Date.now(),
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
    },
    scroll: {
      fullHeight: document.documentElement.scrollHeight,
      capturedHeight: document.documentElement.scrollHeight, // Capture full page
    },
    designTree,
    fonts: [], // TODO: Detect fonts in Phase 6
    stats: {
      totalNodes: stats.nodeCount,
      totalImages: stats.imageCount,
      totalTextNodes: stats.textCount,
      captureTime,
      dataSize: 0, // Will be calculated after serialization
    },
  };

  // Calculate data size
  captureData.stats.dataSize = JSON.stringify(captureData).length;

  return captureData;
}

/**
 * Listen for capture requests
 */
chrome.runtime.onMessage.addListener(
  async (message: ExtensionMessage, _sender, _sendResponse) => {
    if (message.type !== 'START_CAPTURE' || isCapturing) {
      return;
    }

    isCapturing = true;
    const options = { ...DEFAULT_CAPTURE_OPTIONS, ...message.options };

    try {
      reportProgress('traversing', 10, 'Traversing DOM...');

      const captureData = await capture(options);

      reportProgress('sending', 80, 'Sending to server...');

      // Store capture data for service worker to send
      await chrome.storage.local.set({ pendingCapture: captureData });

      // Notify service worker
      chrome.runtime.sendMessage({ type: 'CAPTURE_COMPLETE' });

      reportProgress('done', 100, 'Capture complete!', captureData.stats.totalNodes);
    } catch (error) {
      console.error('Capture error:', error);
      chrome.runtime.sendMessage({
        type: 'CAPTURE_ERROR',
        error: String(error),
      } as ExtensionMessage);
    } finally {
      isCapturing = false;
    }
  }
);

console.log('HTML to Design Content Script loaded');
