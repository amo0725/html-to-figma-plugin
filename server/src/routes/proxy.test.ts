import express, { Express } from 'express';
import request from 'supertest';
import { createProxyRouter } from './proxy';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('proxy routes', () => {
  let app: Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api', createProxyRouter());
    mockFetch.mockReset();
  });

  describe('POST /api/proxy-image', () => {
    it('should proxy a valid external image URL', async () => {
      const imageBuffer = Buffer.from('fake-image-data');
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['content-type', 'image/png']]),
        arrayBuffer: () => Promise.resolve(imageBuffer),
      });

      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'https://example.com/image.png' });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('image/png');
      expect(mockFetch).toHaveBeenCalledWith('https://example.com/image.png', expect.any(Object));
    });

    it('should return 400 when url parameter is missing', async () => {
      const response = await request(app).post('/api/proxy-image').send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Missing url parameter');
    });

    it('should reject invalid URL format', async () => {
      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'not-a-valid-url' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid URL format');
    });

    it('should reject non-HTTP protocols', async () => {
      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'ftp://example.com/file.jpg' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid protocol: only http and https are allowed');
    });

    it('should reject localhost URLs (SSRF protection)', async () => {
      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'http://localhost/internal-image.png' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Access to internal/private addresses is not allowed');
    });

    it('should reject 127.0.0.1 URLs (SSRF protection)', async () => {
      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'http://127.0.0.1:8080/admin' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Access to internal/private addresses is not allowed');
    });

    it('should reject private IP ranges (SSRF protection)', async () => {
      const privateUrls = [
        'http://10.0.0.1/secret',
        'http://192.168.1.1/router',
        'http://172.16.0.1/internal',
      ];

      for (const url of privateUrls) {
        const response = await request(app).post('/api/proxy-image').send({ url });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Access to internal/private addresses is not allowed');
      }
    });

    it('should reject cloud metadata endpoints (SSRF protection)', async () => {
      const metadataUrls = [
        'http://169.254.169.254/latest/meta-data/',
        'http://metadata.google.internal/computeMetadata/',
      ];

      for (const url of metadataUrls) {
        const response = await request(app).post('/api/proxy-image').send({ url });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Access to internal/private addresses is not allowed');
      }
    });

    it('should return error status when external fetch fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      });

      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'https://example.com/not-found.png' });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Failed to fetch image: Not Found');
    });

    it('should return 500 when fetch throws an error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'https://example.com/image.png' });

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Failed to proxy image');
    });

    it('should use default content-type when not provided', async () => {
      const imageBuffer = Buffer.from('fake-data');
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map(), // No content-type
        arrayBuffer: () => Promise.resolve(imageBuffer),
      });

      const response = await request(app)
        .post('/api/proxy-image')
        .send({ url: 'https://example.com/unknown' });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/octet-stream');
    });
  });
});
