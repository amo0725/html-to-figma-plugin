import express, { Express } from 'express';
import request from 'supertest';
import { WebSocketServer } from 'ws';
import { createServer, Server } from 'http';
import pako from 'pako';
import { createCaptureRouter } from './capture';
import { clearAllCaptures, addCapture } from '../store/captureStore';

// Mock capture data
const mockCaptureData = {
  id: 'test-capture-id',
  url: 'https://example.com',
  title: 'Test Page',
  timestamp: Date.now(),
  viewport: { width: 1920, height: 1080, devicePixelRatio: 1 },
  scroll: { fullHeight: 2000, capturedHeight: 2000 },
  designTree: {
    id: 'root',
    name: 'body',
    tag: 'body',
    type: 'frame' as const,
    x: 0,
    y: 0,
    width: 1920,
    height: 2000,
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
      textAlign: 'left' as const,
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
      zIndex: 'auto' as const,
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

describe('capture routes', () => {
  let app: Express;
  let server: Server;
  let wss: WebSocketServer;

  beforeEach(() => {
    clearAllCaptures();
    app = express();
    server = createServer(app);
    wss = new WebSocketServer({ server, path: '/ws' });

    app.use(express.raw({ type: 'application/octet-stream', limit: '50mb' }));
    app.use(express.json({ limit: '50mb' }));
    app.use('/api/captures', createCaptureRouter(wss));
  });

  afterEach(() => {
    wss.close();
    server.close();
  });

  describe('POST /api/captures', () => {
    it('should accept compressed capture data', async () => {
      const jsonString = JSON.stringify(mockCaptureData);
      const compressed = pako.deflate(jsonString);

      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .set('X-Capture-Id', mockCaptureData.id)
        .set('X-Original-Size', String(jsonString.length))
        .send(Buffer.from(compressed));

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.id).toBe(mockCaptureData.id);
    });

    it('should accept uncompressed JSON capture data', async () => {
      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .set('X-Capture-Id', mockCaptureData.id)
        .send(Buffer.from(JSON.stringify(mockCaptureData)));

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 400 when X-Capture-Id header is missing', async () => {
      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .send(Buffer.from(JSON.stringify(mockCaptureData)));

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Missing X-Capture-Id header');
    });

    it('should return 400 when body is empty', async () => {
      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .set('X-Capture-Id', 'test-id')
        .send(Buffer.from(''));

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Empty request body');
    });

    it('should return 400 for invalid capture data', async () => {
      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .set('X-Capture-Id', 'test-id')
        .send(Buffer.from('invalid-data'));

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 for capture data missing required fields', async () => {
      const invalidData = { id: 'test', url: 'https://example.com' }; // missing designTree
      const response = await request(app)
        .post('/api/captures')
        .set('Content-Type', 'application/octet-stream')
        .set('X-Capture-Id', 'test-id')
        .send(Buffer.from(JSON.stringify(invalidData)));

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid capture data: missing required fields');
    });
  });

  describe('GET /api/captures', () => {
    it('should return empty list when no captures', async () => {
      const response = await request(app).get('/api/captures');

      expect(response.status).toBe(200);
      expect(response.body.captures).toEqual([]);
    });

    it('should return list of captures', async () => {
      addCapture(mockCaptureData, 1000);

      const response = await request(app).get('/api/captures');

      expect(response.status).toBe(200);
      expect(response.body.captures).toHaveLength(1);
      expect(response.body.captures[0].id).toBe(mockCaptureData.id);
      expect(response.body.captures[0].title).toBe(mockCaptureData.title);
      expect(response.body.captures[0].url).toBe(mockCaptureData.url);
    });
  });

  describe('GET /api/captures/:id', () => {
    it('should return capture by ID', async () => {
      addCapture(mockCaptureData, 1000);

      const response = await request(app).get(`/api/captures/${mockCaptureData.id}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(mockCaptureData.id);
      expect(response.body.designTree).toBeDefined();
    });

    it('should return 404 for non-existent capture', async () => {
      const response = await request(app).get('/api/captures/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Capture not found');
    });
  });

  describe('DELETE /api/captures/:id', () => {
    it('should delete capture by ID', async () => {
      addCapture(mockCaptureData, 1000);

      const response = await request(app).delete(`/api/captures/${mockCaptureData.id}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify it's deleted
      const getResponse = await request(app).get(`/api/captures/${mockCaptureData.id}`);
      expect(getResponse.status).toBe(404);
    });

    it('should return 404 when deleting non-existent capture', async () => {
      const response = await request(app).delete('/api/captures/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Capture not found');
    });
  });
});
