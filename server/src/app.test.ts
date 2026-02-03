import request from 'supertest';
import WebSocket from 'ws';
import { createApp, VERSION } from './app';
import { clearAllCaptures, stopCleanup, addCapture } from './store/captureStore';

describe('app', () => {
  let app: ReturnType<typeof createApp>['app'];
  let server: ReturnType<typeof createApp>['server'];
  let wss: ReturnType<typeof createApp>['wss'];

  beforeEach(() => {
    clearAllCaptures();
    const components = createApp();
    app = components.app;
    server = components.server;
    wss = components.wss;
  });

  afterEach(() => {
    stopCleanup();
    wss.close();
    server.close();
  });

  describe('GET /health', () => {
    it('should return health status with version', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: 'ok',
        version: VERSION,
        captures: 0,
      });
    });

    it('should return correct capture count', async () => {
      // Add a capture
      addCapture(
        {
          id: 'test-1',
          url: 'https://example.com',
          title: 'Test',
          timestamp: Date.now(),
          viewport: { width: 1920, height: 1080, devicePixelRatio: 1 },
          scroll: { fullHeight: 1000, capturedHeight: 1000 },
          designTree: {
            id: 'root',
            name: 'body',
            tag: 'body',
            type: 'frame' as const,
            x: 0,
            y: 0,
            width: 1920,
            height: 1000,
            relativeX: 0,
            relativeY: 0,
            visible: true,
            isClipped: false,
            styles: {} as any,
            children: [],
          },
          fonts: [],
          stats: {
            totalNodes: 1,
            totalImages: 0,
            totalTextNodes: 0,
            captureTime: 100,
            dataSize: 500,
          },
        },
        500
      );

      const response = await request(app).get('/health');
      expect(response.body.captures).toBe(1);
    });
  });

  describe('WebSocket', () => {
    it('should respond to ping with pong', (done) => {
      const port = 4444;
      server.listen(port, () => {
        const ws = new WebSocket(`ws://localhost:${port}/ws`);

        ws.on('open', () => {
          ws.send(JSON.stringify({ type: 'ping' }));
        });

        ws.on('message', (data) => {
          const message = JSON.parse(data.toString());
          expect(message.type).toBe('pong');
          ws.close();
          done();
        });
      });
    });

    it('should handle invalid JSON messages gracefully', (done) => {
      const port = 4445;
      server.listen(port, () => {
        const ws = new WebSocket(`ws://localhost:${port}/ws`);

        ws.on('open', () => {
          ws.send('not valid json');
          // If no error thrown after sending, test passes
          setTimeout(() => {
            ws.close();
            done();
          }, 100);
        });
      });
    });
  });

  describe('CORS', () => {
    it('should allow chrome-extension origin', async () => {
      const response = await request(app)
        .options('/health')
        .set('Origin', 'chrome-extension://abcdef123456');

      expect(response.headers['access-control-allow-origin']).toBe(
        'chrome-extension://abcdef123456'
      );
    });

    it('should allow figma.com origin', async () => {
      const response = await request(app)
        .options('/health')
        .set('Origin', 'https://www.figma.com');

      expect(response.headers['access-control-allow-origin']).toBe('https://www.figma.com');
    });

    it('should allow localhost origin', async () => {
      const response = await request(app)
        .options('/health')
        .set('Origin', 'http://localhost:3333');

      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3333');
    });
  });
});
