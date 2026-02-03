import { Router, Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import pako from 'pako';
import {
  addCapture,
  getCapture,
  getAllCaptures,
  deleteCapture,
} from '../store/captureStore';
import { logger } from '../utils/logger';
import type {
  CaptureData,
  CaptureListResponse,
  CreateCaptureResponse,
  DeleteCaptureResponse,
  WSNewCaptureMessage,
  WSCaptureDeletedMessage,
} from '../types/index';

export function createCaptureRouter(wss: WebSocketServer): Router {
  const router = Router();

  /**
   * Broadcast message to all connected WebSocket clients
   */
  function broadcast(message: WSNewCaptureMessage | WSCaptureDeletedMessage): void {
    const data = JSON.stringify(message);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  /**
   * POST /api/captures
   * Receive compressed capture data from Chrome Extension
   */
  router.post('/', async (req: Request, res: Response) => {
    try {
      const captureId = req.headers['x-capture-id'] as string;
      const originalSize = parseInt(req.headers['x-original-size'] as string, 10);

      if (!captureId) {
        res.status(400).json({
          success: false,
          id: '',
          message: 'Missing X-Capture-Id header',
        } as CreateCaptureResponse);
        return;
      }

      // Get raw body as Buffer
      const compressedData = req.body as Buffer;

      if (!compressedData || compressedData.length === 0) {
        res.status(400).json({
          success: false,
          id: '',
          message: 'Empty request body',
        } as CreateCaptureResponse);
        return;
      }

      // Decompress data
      let captureData: CaptureData;
      try {
        const decompressed = pako.inflate(compressedData, { to: 'string' });
        captureData = JSON.parse(decompressed);
      } catch (decompressError) {
        // Try parsing as plain JSON (for testing or uncompressed data)
        try {
          captureData = JSON.parse(compressedData.toString('utf-8'));
        } catch {
          res.status(400).json({
            success: false,
            id: '',
            message: 'Invalid capture data: failed to decompress or parse',
          } as CreateCaptureResponse);
          return;
        }
      }

      // Validate required fields
      if (!captureData.id || !captureData.url || !captureData.designTree) {
        res.status(400).json({
          success: false,
          id: '',
          message: 'Invalid capture data: missing required fields',
        } as CreateCaptureResponse);
        return;
      }

      // Store capture
      addCapture(captureData, compressedData.length);

      // Broadcast to WebSocket clients
      broadcast({
        type: 'new-capture',
        id: captureData.id,
        url: captureData.url,
        title: captureData.title,
        timestamp: captureData.timestamp,
      });

      logger.info(`📥 Received capture: ${captureData.title} (${captureData.id})`);
      logger.info(`   Nodes: ${captureData.stats.totalNodes}, Size: ${compressedData.length} bytes`);

      res.json({
        success: true,
        id: captureData.id,
      } as CreateCaptureResponse);
    } catch (error) {
      logger.error('Error processing capture:', error);
      res.status(500).json({
        success: false,
        id: '',
        message: 'Internal server error',
      } as CreateCaptureResponse);
    }
  });

  /**
   * GET /api/captures
   * List all captures (summary only, no full designTree)
   */
  router.get('/', (_req: Request, res: Response) => {
    const captures = getAllCaptures();

    const response: CaptureListResponse = {
      captures: captures.map((stored) => ({
        id: stored.data.id,
        url: stored.data.url,
        title: stored.data.title,
        timestamp: stored.data.timestamp,
        viewport: {
          width: stored.data.viewport.width,
          height: stored.data.viewport.height,
        },
        stats: {
          totalNodes: stored.data.stats.totalNodes,
          totalImages: stored.data.stats.totalImages,
        },
        screenshot: stored.data.screenshot,
      })),
    };

    res.json(response);
  });

  /**
   * GET /api/captures/:id
   * Get full capture data by ID
   */
  router.get('/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const stored = getCapture(id);

    if (!stored) {
      res.status(404).json({ error: 'Capture not found' });
      return;
    }

    res.json(stored.data);
  });

  /**
   * DELETE /api/captures/:id
   * Delete a capture by ID
   */
  router.delete('/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const deleted = deleteCapture(id);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Capture not found',
      } as DeleteCaptureResponse);
      return;
    }

    // Broadcast deletion to WebSocket clients
    broadcast({
      type: 'capture-deleted',
      id,
    });

    logger.info(`🗑️ Deleted capture: ${id}`);

    res.json({
      success: true,
    } as DeleteCaptureResponse);
  });

  return router;
}
