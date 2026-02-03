import type { CaptureData } from '../types/index';

export interface StoredCapture {
  data: CaptureData;
  compressedSize: number;
  receivedAt: number;
}

// Configuration
const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour
const MAX_CAPTURES = 20;
const CLEANUP_INTERVAL_MS = 60 * 1000; // 1 minute

// In-memory store
const captures = new Map<string, StoredCapture>();

// Cleanup timer reference for testing
let cleanupTimer: NodeJS.Timeout | null = null;

/**
 * Start automatic cleanup of expired captures
 */
export function startCleanup(): void {
  if (cleanupTimer) return;

  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, capture] of captures) {
      if (now - capture.receivedAt > MAX_AGE_MS) {
        captures.delete(id);
      }
    }
  }, CLEANUP_INTERVAL_MS);
}

/**
 * Stop automatic cleanup (for testing)
 */
export function stopCleanup(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

/**
 * Add a new capture to the store
 */
export function addCapture(data: CaptureData, compressedSize: number): void {
  // Enforce max captures limit - remove oldest if at limit
  if (captures.size >= MAX_CAPTURES) {
    let oldestId: string | null = null;
    let oldestTime = Infinity;

    for (const [id, capture] of captures) {
      if (capture.receivedAt < oldestTime) {
        oldestTime = capture.receivedAt;
        oldestId = id;
      }
    }

    if (oldestId) {
      captures.delete(oldestId);
    }
  }

  captures.set(data.id, {
    data,
    compressedSize,
    receivedAt: Date.now(),
  });
}

/**
 * Get a capture by ID
 */
export function getCapture(id: string): StoredCapture | undefined {
  return captures.get(id);
}

/**
 * Get all captures
 */
export function getAllCaptures(): StoredCapture[] {
  return Array.from(captures.values()).sort(
    (a, b) => b.receivedAt - a.receivedAt
  );
}

/**
 * Delete a capture by ID
 */
export function deleteCapture(id: string): boolean {
  return captures.delete(id);
}

/**
 * Get the number of captures
 */
export function getCaptureCount(): number {
  return captures.size;
}

/**
 * Clear all captures (for testing)
 */
export function clearAllCaptures(): void {
  captures.clear();
}

/**
 * Check if a capture exists
 */
export function hasCapture(id: string): boolean {
  return captures.has(id);
}
