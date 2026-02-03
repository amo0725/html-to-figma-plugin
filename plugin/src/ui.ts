interface CaptureListItem {
  id: string;
  url: string;
  title: string;
  timestamp: number;
  viewport: { width: number; height: number };
  stats: { totalNodes: number; totalImages: number };
  screenshot?: string;
}

interface CaptureData {
  id: string;
  url: string;
  title: string;
  timestamp: number;
  viewport: { width: number; height: number; devicePixelRatio: number };
  scroll: { fullHeight: number; capturedHeight: number };
  screenshot?: string;
  designTree: unknown;
  fonts: unknown[];
  stats: { totalNodes: number; totalImages: number; totalTextNodes: number; captureTime: number; dataSize: number };
}

const SERVER_URL = 'http://localhost:3333';

// DOM Elements
const serverStatusEl = document.getElementById('serverStatus')!;
const statusDot = serverStatusEl.querySelector('.status-dot')!;
const statusText = serverStatusEl.querySelector('.status-text')!;
const capturesListEl = document.getElementById('capturesList')!;
const refreshBtn = document.getElementById('refreshBtn')!;
const importOptionsEl = document.getElementById('importOptions')!;
const importBtn = document.getElementById('importBtn')!;
const applyAutoLayoutCheckbox = document.getElementById('applyAutoLayout') as HTMLInputElement;
const includeScreenshotCheckbox = document.getElementById('includeScreenshot') as HTMLInputElement;
const progressSection = document.getElementById('progressSection')!;
const progressFill = document.getElementById('progressFill')!;
const progressText = document.getElementById('progressText')!;
const resultSection = document.getElementById('resultSection')!;
const resultText = document.getElementById('resultText')!;
const errorSection = document.getElementById('errorSection')!;
const errorText = document.getElementById('errorText')!;

let captures: CaptureListItem[] = [];
let selectedCaptureId: string | null = null;
let isServerOnline = false;
let ws: WebSocket | null = null;

/**
 * Check server health
 */
async function checkServer(): Promise<void> {
  statusText.textContent = 'Connecting...';
  statusDot.className = 'status-dot';

  try {
    const response = await fetch(`${SERVER_URL}/health`);
    if (response.ok) {
      const data = await response.json();
      isServerOnline = true;
      statusDot.className = 'status-dot online';
      statusText.textContent = `Connected (${data.captures} captures)`;
      connectWebSocket();
    } else {
      throw new Error('Server error');
    }
  } catch {
    isServerOnline = false;
    statusDot.className = 'status-dot offline';
    statusText.textContent = 'Server offline';
  }
}

/**
 * Connect to WebSocket for real-time updates
 */
function connectWebSocket(): void {
  if (ws && ws.readyState === WebSocket.OPEN) return;

  ws = new WebSocket(`ws://localhost:3333/ws`);

  ws.onopen = () => {
    console.log('WebSocket connected');
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'new-capture') {
        // Refresh captures list
        fetchCaptures();
      } else if (data.type === 'capture-deleted') {
        // Remove from list
        captures = captures.filter((c) => c.id !== data.id);
        renderCaptures();
      }
    } catch {
      // Ignore invalid messages
    }
  };

  ws.onclose = () => {
    console.log('WebSocket disconnected');
    // Attempt reconnect after 3 seconds
    setTimeout(connectWebSocket, 3000);
  };

  ws.onerror = () => {
    console.log('WebSocket error');
  };
}

/**
 * Fetch captures from server
 */
async function fetchCaptures(): Promise<void> {
  if (!isServerOnline) return;

  try {
    const response = await fetch(`${SERVER_URL}/api/captures`);
    if (response.ok) {
      const data = await response.json();
      captures = data.captures;
      renderCaptures();
    }
  } catch (error) {
    console.error('Failed to fetch captures:', error);
  }
}

/**
 * Render captures list
 */
function renderCaptures(): void {
  if (captures.length === 0) {
    capturesListEl.innerHTML = `
      <div class="empty-state">
        <p>No captures yet.</p>
        <p class="hint">Use the Chrome Extension to capture a webpage.</p>
      </div>
    `;
    importOptionsEl.style.display = 'none';
    return;
  }

  capturesListEl.innerHTML = captures
    .map(
      (capture) => `
      <div class="capture-item ${capture.id === selectedCaptureId ? 'selected' : ''}" data-id="${capture.id}">
        <div class="capture-item-header">
          <div class="capture-thumbnail">
            ${capture.screenshot ? `<img src="${capture.screenshot}" alt="">` : ''}
          </div>
          <div class="capture-info">
            <div class="capture-title">${escapeHtml(capture.title)}</div>
            <div class="capture-url">${escapeHtml(capture.url)}</div>
            <div class="capture-meta">
              ${capture.stats.totalNodes} nodes · ${capture.viewport.width}×${capture.viewport.height}
            </div>
          </div>
        </div>
      </div>
    `
    )
    .join('');

  // Add click handlers
  capturesListEl.querySelectorAll('.capture-item').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-id')!;
      selectCapture(id);
    });
  });
}

/**
 * Select a capture
 */
function selectCapture(id: string): void {
  selectedCaptureId = id;
  renderCaptures();
  importOptionsEl.style.display = 'block';
  hideResult();
  hideError();
}

/**
 * Import selected capture
 */
async function importCapture(): Promise<void> {
  if (!selectedCaptureId) return;

  hideResult();
  hideError();
  showProgress();
  importBtn.disabled = true;

  try {
    // Fetch full capture data
    const response = await fetch(`${SERVER_URL}/api/captures/${selectedCaptureId}`);
    if (!response.ok) {
      throw new Error('Failed to fetch capture data');
    }

    const captureData: CaptureData = await response.json();

    // Send to main thread
    parent.postMessage(
      {
        pluginMessage: {
          type: 'import-capture',
          captureData,
          options: {
            applyAutoLayout: applyAutoLayoutCheckbox.checked,
            createComponents: false,
            includeScreenshot: includeScreenshotCheckbox.checked,
            flattenDecorative: false,
          },
        },
      },
      '*'
    );
  } catch (error) {
    hideProgress();
    showError(String(error));
    importBtn.disabled = false;
  }
}

/**
 * Show progress
 */
function showProgress(): void {
  progressSection.style.display = 'block';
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
  progressSection.style.display = 'none';
}

/**
 * Show result
 */
function showResult(message: string): void {
  resultText.textContent = message;
  resultSection.style.display = 'block';
}

/**
 * Hide result
 */
function hideResult(): void {
  resultSection.style.display = 'none';
}

/**
 * Show error
 */
function showError(message: string): void {
  errorText.textContent = message;
  errorSection.style.display = 'block';
}

/**
 * Hide error
 */
function hideError(): void {
  errorSection.style.display = 'none';
}

/**
 * Escape HTML
 */
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Handle messages from main thread
window.onmessage = (event) => {
  const msg = event.data.pluginMessage;
  if (!msg) return;

  switch (msg.type) {
    case 'progress':
      updateProgress(msg.progress, msg.message);
      break;

    case 'import-complete':
      hideProgress();
      showResult(`Imported ${msg.nodeCount} layers successfully!`);
      importBtn.disabled = false;
      break;

    case 'import-error':
      hideProgress();
      showError(msg.error);
      importBtn.disabled = false;
      break;
  }
};

// Event listeners
refreshBtn.addEventListener('click', fetchCaptures);
importBtn.addEventListener('click', importCapture);

// Initialize
checkServer();
fetchCaptures();

// Periodically check server
setInterval(checkServer, 30000);
