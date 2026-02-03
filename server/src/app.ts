import express from 'express';
import cors from 'cors';
import { createServer, Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createCaptureRouter } from './routes/capture';
import { createProxyRouter } from './routes/proxy';
import { getCaptureCount } from './store/captureStore';
import type { HealthResponse } from './types/index';

export const VERSION = '1.0.0';

export interface AppComponents {
  app: express.Express;
  server: Server;
  wss: WebSocketServer;
}

/**
 * Create and configure the Express application
 */
export function createApp(): AppComponents {
  // Create Express app
  const app = express();
  const server = createServer(app);

  // Create WebSocket server
  const wss = new WebSocketServer({ server, path: '/ws' });

  // WebSocket connection handling
  wss.on('connection', (ws: WebSocket) => {
    ws.on('message', (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch {
        // Ignore invalid messages
      }
    });

    ws.on('error', () => {
      // Silently handle WebSocket errors
    });
  });

  // CORS configuration - allow trusted origins
  // Custom origin function to handle 'null' origin from Figma plugin iframe
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl)
        if (!origin) {
          return callback(null, true);
        }

        // Figma plugin runs in sandboxed iframe with 'null' origin
        if (origin === 'null') {
          return callback(null, true);
        }

        // Chrome extension
        if (origin.startsWith('chrome-extension://')) {
          return callback(null, true);
        }

        // Figma domains
        if (/^https:\/\/.*\.figma\.com$/.test(origin)) {
          return callback(null, true);
        }

        // Localhost
        if (origin === 'http://localhost:3333' || origin === 'http://127.0.0.1:3333') {
          return callback(null, true);
        }

        // Reject other origins
        callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Capture-Id', 'X-Original-Size'],
    })
  );

  // Body parsers
  app.use(express.raw({ type: 'application/octet-stream', limit: '50mb' }));
  app.use(express.json({ limit: '50mb' }));

  // Health check endpoint
  app.get('/health', (_req, res) => {
    const response: HealthResponse = {
      status: 'ok',
      version: VERSION,
      captures: getCaptureCount(),
    };
    res.json(response);
  });

  // API routes
  app.use('/api/captures', createCaptureRouter(wss));
  app.use('/api', createProxyRouter());

  return { app, server, wss };
}
