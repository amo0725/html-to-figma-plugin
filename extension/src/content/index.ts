import { v4 as uuidv4 } from 'uuid';
import type { CaptureData } from '../../../shared/types/designNode';
import type { CaptureOptions, ExtensionMessage } from '../shared/types';
import { DEFAULT_CAPTURE_OPTIONS } from '../shared/constants';
import { walkDOM, WalkStats } from './domWalker';

// Prevent multiple initializations when script is injected multiple times
declare global {
  interface Window {
    __htmlToDesignInitialized?: boolean;
    __htmlToDesignCapturing?: boolean;
  }
}

// If already initialized, exit early to prevent duplicate listeners
if (window.__htmlToDesignInitialized) {
  // Script already loaded - do nothing
} else {
  window.__htmlToDesignInitialized = true;
  initializeContentScript();
}

/**
 * Initialize the content script (only runs once per page)
 */
function initializeContentScript(): void {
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
        capturedHeight: document.documentElement.scrollHeight,
      },
      designTree,
      fonts: [],
      stats: {
        totalNodes: stats.nodeCount,
        totalImages: stats.imageCount,
        totalTextNodes: stats.textCount,
        captureTime,
        dataSize: 0,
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
      if (message.type !== 'START_CAPTURE') {
        return;
      }

      // Use window flag to prevent concurrent captures
      if (window.__htmlToDesignCapturing) {
        return;
      }

      window.__htmlToDesignCapturing = true;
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
        chrome.runtime.sendMessage({
          type: 'CAPTURE_ERROR',
          error: error instanceof Error ? error.message : 'Capture failed',
        } as ExtensionMessage);
      } finally {
        window.__htmlToDesignCapturing = false;
      }
    }
  );
}
