import { SERVER_URL } from '../shared/constants';
import type { ExtensionMessage, CaptureOptions, ServerStatus } from '../shared/types';
import type { CaptureData } from '../../../shared/types/designNode';
import pako from 'pako';

/**
 * Check if the local server is online
 */
async function checkServerHealth(): Promise<ServerStatus> {
  try {
    const response = await fetch(`${SERVER_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });

    if (response.ok) {
      const data = await response.json();
      return {
        online: true,
        version: data.version,
        captureCount: data.captures,
      };
    }
    return { online: false };
  } catch {
    return { online: false };
  }
}

/**
 * Send capture data to the local server
 */
async function sendCaptureToServer(captureData: CaptureData): Promise<boolean> {
  try {
    // Compress data
    const jsonString = JSON.stringify(captureData);
    const compressed = pako.deflate(jsonString);

    const response = await fetch(`${SERVER_URL}/api/captures`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Capture-Id': captureData.id,
        'X-Original-Size': String(jsonString.length),
      },
      body: compressed,
    });

    return response.ok;
  } catch (error) {
    console.error('Failed to send capture to server:', error);
    return false;
  }
}

/**
 * Handle messages from popup and content scripts
 */
chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse) => {
    if (message.type === 'CHECK_SERVER') {
      checkServerHealth().then(sendResponse);
      return true; // Keep channel open for async response
    }

    if (message.type === 'START_CAPTURE') {
      handleStartCapture(message.options!, sender.tab?.id);
      return false;
    }

    if (message.type === 'CAPTURE_COMPLETE') {
      // Content script finished, now send to server
      chrome.storage.local.get(['pendingCapture'], async (result) => {
        if (result.pendingCapture) {
          const success = await sendCaptureToServer(result.pendingCapture);
          chrome.storage.local.remove(['pendingCapture']);

          // Notify popup
          chrome.runtime.sendMessage({
            type: success ? 'CAPTURE_COMPLETE' : 'CAPTURE_ERROR',
            captureId: result.pendingCapture.id,
            error: success ? undefined : 'Failed to send to server',
          });
        }
      });
      return false;
    }

    return false;
  }
);

/**
 * Start capture process by injecting content script
 */
async function handleStartCapture(
  options: CaptureOptions,
  tabId?: number
): Promise<void> {
  if (!tabId) {
    console.error('No tab ID provided');
    return;
  }

  try {
    // Inject content script and execute capture
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });

    // Send capture options to content script
    chrome.tabs.sendMessage(tabId, {
      type: 'START_CAPTURE',
      options,
    });
  } catch (error) {
    console.error('Failed to start capture:', error);
    chrome.runtime.sendMessage({
      type: 'CAPTURE_ERROR',
      error: String(error),
    });
  }
}

// Log when service worker starts
console.log('HTML to Design Extension - Service Worker started');
