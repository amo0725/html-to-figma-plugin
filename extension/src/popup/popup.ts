import type { ExtensionMessage, CaptureOptions, ServerStatus } from '../shared/types';

// DOM Elements
const serverStatusEl = document.getElementById('serverStatus')!;
const statusDot = serverStatusEl.querySelector('.status-dot') as HTMLElement;
const statusText = serverStatusEl.querySelector('.status-text') as HTMLElement;
const pageTitleEl = document.getElementById('pageTitle')!;
const pageUrlEl = document.getElementById('pageUrl')!;
const captureBtn = document.getElementById('captureBtn') as HTMLButtonElement;
const btnText = captureBtn.querySelector('.btn-text') as HTMLElement;
const btnLoading = captureBtn.querySelector('.btn-loading') as HTMLElement;
const progressContainer = document.getElementById('progressContainer')!;
const progressFill = document.getElementById('progressFill')!;
const progressText = document.getElementById('progressText')!;
const resultEl = document.getElementById('result')!;
const resultText = document.getElementById('resultText')!;
const errorEl = document.getElementById('error')!;
const errorText = document.getElementById('errorText')!;

// Options
const includeImagesCheckbox = document.getElementById('includeImages') as HTMLInputElement;
const includeSVGsCheckbox = document.getElementById('includeSVGs') as HTMLInputElement;
const detectAutoLayoutCheckbox = document.getElementById('detectAutoLayout') as HTMLInputElement;
const maxDepthSelect = document.getElementById('maxDepth') as HTMLSelectElement;

let isServerOnline = false;

/**
 * Check server status
 */
async function checkServer(): Promise<void> {
  statusText.textContent = 'Checking...';
  statusDot.className = 'status-dot';

  try {
    const response = await chrome.runtime.sendMessage({ type: 'CHECK_SERVER' });
    const status = response as ServerStatus;

    isServerOnline = status.online;

    if (status.online) {
      statusDot.className = 'status-dot online';
      statusText.textContent = `Connected (v${status.version})`;
      captureBtn.disabled = false;
    } else {
      statusDot.className = 'status-dot offline';
      statusText.textContent = 'Server offline';
      captureBtn.disabled = true;
    }
  } catch (error) {
    isServerOnline = false;
    statusDot.className = 'status-dot offline';
    statusText.textContent = 'Server offline';
    captureBtn.disabled = true;
  }
}

/**
 * Get current tab info
 */
async function getCurrentTab(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      pageTitleEl.textContent = tab.title || 'Untitled';
      pageUrlEl.textContent = tab.url || '';
    }
  } catch (error) {
    pageTitleEl.textContent = 'Unable to access page';
    pageUrlEl.textContent = '';
  }
}

/**
 * Get capture options from UI
 */
function getCaptureOptions(): CaptureOptions {
  return {
    includeImages: includeImagesCheckbox.checked,
    includeSVGs: includeSVGsCheckbox.checked,
    detectAutoLayout: detectAutoLayoutCheckbox.checked,
    detectComponents: false,
    capturePseudoElements: true,
    maxDepth: parseInt(maxDepthSelect.value, 10),
    maxNodes: 3000,
    captureMode: 'visible',
  };
}

/**
 * Start capture
 */
async function startCapture(): Promise<void> {
  if (!isServerOnline) {
    showError('Server is offline. Please start the local server.');
    return;
  }

  // Reset UI
  hideResult();
  hideError();
  showProgress();

  // Disable button and show loading
  captureBtn.disabled = true;
  btnText.style.display = 'none';
  btnLoading.style.display = 'flex';

  const options = getCaptureOptions();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error('No active tab');
    }

    // Inject and execute content script directly
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });

    // Send capture options to content script
    chrome.tabs.sendMessage(tab.id, {
      type: 'START_CAPTURE',
      options,
    } as ExtensionMessage);

  } catch (error) {
    showError(String(error));
    resetButton();
  }
}

/**
 * Show progress
 */
function showProgress(): void {
  progressContainer.style.display = 'block';
  progressFill.style.width = '0%';
  progressText.textContent = 'Preparing...';
}

/**
 * Update progress
 */
function updateProgress(progress: number, message: string): void {
  progressFill.style.width = `${progress}%`;
  progressText.textContent = message;
}

/**
 * Hide progress
 */
function hideProgress(): void {
  progressContainer.style.display = 'none';
}

/**
 * Show result
 */
function showResult(message: string): void {
  resultText.textContent = message;
  resultEl.style.display = 'block';
}

/**
 * Hide result
 */
function hideResult(): void {
  resultEl.style.display = 'none';
}

/**
 * Show error
 */
function showError(message: string): void {
  errorText.textContent = message;
  errorEl.style.display = 'block';
}

/**
 * Hide error
 */
function hideError(): void {
  errorEl.style.display = 'none';
}

/**
 * Reset button state
 */
function resetButton(): void {
  captureBtn.disabled = !isServerOnline;
  btnText.style.display = 'block';
  btnLoading.style.display = 'none';
}

/**
 * Handle messages from background script
 */
chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === 'CAPTURE_PROGRESS' && message.progress) {
    const { progress, message: msg, nodeCount } = message.progress;
    const text = nodeCount ? `${msg} (${nodeCount} nodes)` : msg;
    updateProgress(progress, text);
  }

  if (message.type === 'CAPTURE_COMPLETE') {
    hideProgress();
    showResult('Capture sent to Figma! Open the plugin to import.');
    resetButton();
  }

  if (message.type === 'CAPTURE_ERROR') {
    hideProgress();
    showError(message.error || 'Unknown error');
    resetButton();
  }
});

// Event listeners
captureBtn.addEventListener('click', startCapture);

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  checkServer();
  getCurrentTab();

  // Periodically check server status
  setInterval(checkServer, 10000);
});
