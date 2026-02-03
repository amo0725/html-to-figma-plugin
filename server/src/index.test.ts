import request from 'supertest';
import { createApp, VERSION } from './app';
import { clearAllCaptures, stopCleanup } from './store/captureStore';

describe('server app', () => {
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
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.version).toBe(VERSION);
      expect(typeof response.body.captures).toBe('number');
    });
  });
});
