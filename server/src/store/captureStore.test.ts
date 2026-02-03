import {
  addCapture,
  getCapture,
  getAllCaptures,
  deleteCapture,
  getCaptureCount,
  clearAllCaptures,
  hasCapture,
  startCleanup,
  stopCleanup,
} from './captureStore';
import type { CaptureData } from '../types/index';

// Helper to create mock capture data
function createMockCapture(id: string, title: string = 'Test Page'): CaptureData {
  return {
    id,
    url: `https://example.com/${id}`,
    title,
    timestamp: Date.now(),
    viewport: { width: 1440, height: 900, devicePixelRatio: 2 },
    scroll: { fullHeight: 2000, capturedHeight: 900 },
    designTree: {
      id: 'root',
      name: 'body',
      tag: 'body',
      type: 'frame',
      x: 0,
      y: 0,
      width: 1440,
      height: 900,
      relativeX: 0,
      relativeY: 0,
      visible: true,
      isClipped: false,
      styles: {
        backgroundColor: '#ffffff',
        color: '#000000',
        fontSize: 16,
        fontWeight: '400',
        fontFamily: 'Arial',
        fontStyle: 'normal',
        lineHeight: 1.5,
        letterSpacing: 0,
        textAlign: 'left',
        textDecoration: 'none',
        textTransform: 'none',
        whiteSpace: 'normal',
        wordBreak: 'normal',
        textOverflow: 'clip',
        borderTopWidth: 0,
        borderRightWidth: 0,
        borderBottomWidth: 0,
        borderLeftWidth: 0,
        borderTopColor: null,
        borderRightColor: null,
        borderBottomColor: null,
        borderLeftColor: null,
        borderTopStyle: 'none',
        borderRightStyle: 'none',
        borderBottomStyle: 'none',
        borderLeftStyle: 'none',
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
        borderBottomRightRadius: 0,
        borderBottomLeftRadius: 0,
        paddingTop: 0,
        paddingRight: 0,
        paddingBottom: 0,
        paddingLeft: 0,
        marginTop: 0,
        marginRight: 0,
        marginBottom: 0,
        marginLeft: 0,
        opacity: 1,
        boxShadows: null,
        textShadow: null,
        filter: null,
        backdropFilter: null,
        mixBlendMode: 'normal',
        overflowX: 'visible',
        overflowY: 'visible',
        transform: null,
        transformOrigin: 'center',
        cursor: 'auto',
        pointerEvents: 'auto',
        zIndex: 'auto',
        position: 'static',
        display: 'block',
        objectFit: 'fill',
      },
      children: [],
    },
    fonts: [],
    stats: {
      totalNodes: 1,
      totalImages: 0,
      totalTextNodes: 0,
      captureTime: 100,
      dataSize: 1000,
    },
  };
}

describe('captureStore', () => {
  beforeEach(() => {
    clearAllCaptures();
  });

  describe('addCapture', () => {
    it('should add a capture to the store', () => {
      const capture = createMockCapture('test-1');
      addCapture(capture, 500);

      expect(getCaptureCount()).toBe(1);
      expect(hasCapture('test-1')).toBe(true);
    });

    it('should enforce max captures limit by removing oldest', () => {
      // Add 21 captures (max is 20)
      for (let i = 0; i < 21; i++) {
        const capture = createMockCapture(`test-${i}`);
        addCapture(capture, 500);
      }

      expect(getCaptureCount()).toBe(20);
      // First capture should be removed
      expect(hasCapture('test-0')).toBe(false);
      // Last capture should exist
      expect(hasCapture('test-20')).toBe(true);
    });
  });

  describe('getCapture', () => {
    it('should return capture by ID', () => {
      const capture = createMockCapture('test-1', 'My Page');
      addCapture(capture, 500);

      const stored = getCapture('test-1');
      expect(stored).toBeDefined();
      expect(stored?.data.title).toBe('My Page');
      expect(stored?.compressedSize).toBe(500);
    });

    it('should return undefined for non-existent ID', () => {
      const stored = getCapture('non-existent');
      expect(stored).toBeUndefined();
    });
  });

  describe('getAllCaptures', () => {
    it('should return all captures sorted by receivedAt (newest first)', async () => {
      const capture1 = createMockCapture('test-1', 'First');
      addCapture(capture1, 500);

      // Small delay to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      const capture2 = createMockCapture('test-2', 'Second');
      addCapture(capture2, 600);

      const all = getAllCaptures();
      expect(all).toHaveLength(2);
      expect(all[0].data.title).toBe('Second');
      expect(all[1].data.title).toBe('First');
    });

    it('should return empty array when no captures', () => {
      const all = getAllCaptures();
      expect(all).toEqual([]);
    });
  });

  describe('deleteCapture', () => {
    it('should delete a capture and return true', () => {
      const capture = createMockCapture('test-1');
      addCapture(capture, 500);

      const result = deleteCapture('test-1');
      expect(result).toBe(true);
      expect(hasCapture('test-1')).toBe(false);
      expect(getCaptureCount()).toBe(0);
    });

    it('should return false when capture does not exist', () => {
      const result = deleteCapture('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('getCaptureCount', () => {
    it('should return correct count', () => {
      expect(getCaptureCount()).toBe(0);

      addCapture(createMockCapture('test-1'), 500);
      expect(getCaptureCount()).toBe(1);

      addCapture(createMockCapture('test-2'), 500);
      expect(getCaptureCount()).toBe(2);
    });
  });

  describe('hasCapture', () => {
    it('should return true for existing capture', () => {
      addCapture(createMockCapture('test-1'), 500);
      expect(hasCapture('test-1')).toBe(true);
    });

    it('should return false for non-existent capture', () => {
      expect(hasCapture('non-existent')).toBe(false);
    });
  });

  describe('clearAllCaptures', () => {
    it('should remove all captures', () => {
      addCapture(createMockCapture('test-1'), 500);
      addCapture(createMockCapture('test-2'), 500);

      clearAllCaptures();

      expect(getCaptureCount()).toBe(0);
      expect(getAllCaptures()).toEqual([]);
    });
  });

  describe('cleanup timer', () => {
    afterEach(() => {
      stopCleanup();
    });

    it('should start cleanup without error', () => {
      expect(() => startCleanup()).not.toThrow();
    });

    it('should not start multiple cleanup timers', () => {
      startCleanup();
      startCleanup(); // Should be a no-op
      expect(() => stopCleanup()).not.toThrow();
    });

    it('should stop cleanup without error', () => {
      startCleanup();
      expect(() => stopCleanup()).not.toThrow();
    });

    it('should handle stop when not started', () => {
      expect(() => stopCleanup()).not.toThrow();
    });
  });
});
