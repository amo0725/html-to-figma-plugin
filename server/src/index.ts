import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createCaptureRouter } from './routes/capture';
import { createProxyRouter } from './routes/proxy';
import { getCaptureCount, startCleanup } from './store/captureStore';
import type { HealthResponse } from './types/index';

const VERSION = '1.0.0';
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3333;

// Create Express app
const app = express();
const server = createServer(app);

// Create WebSocket server
const wss = new WebSocketServer({ server, path: '/ws' });

// WebSocket connection handling
wss.on('connection', (ws: WebSocket) => {
  console.log('🔌 WebSocket client connected');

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

  ws.on('close', () => {
    console.log('🔌 WebSocket client disconnected');
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// CORS configuration
app.use(
  cors({
    origin: [
      /^chrome-extension:\/\/.*/,
      /^https:\/\/.*\.figma\.com$/,
      'null', // For local file access
      '*',
    ],
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'X-Capture-Id',
      'X-Original-Size',
    ],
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

// Start automatic cleanup
startCleanup();

// Start server
server.listen(PORT, () => {
  console.log('');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║                                                        ║');
  console.log('║   🚀 HTML to Design Server                             ║');
  console.log('║                                                        ║');
  console.log(`║   HTTP:      http://localhost:${PORT}                    ║`);
  console.log(`║   WebSocket: ws://localhost:${PORT}/ws                   ║`);
  console.log('║                                                        ║');
  console.log('║   Ready to receive captures from Chrome Extension      ║');
  console.log('║                                                        ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('');
});

export { app, server, wss };
