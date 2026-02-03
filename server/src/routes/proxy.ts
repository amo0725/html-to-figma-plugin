import { Router, Request, Response } from 'express';
import type { ProxyImageRequest } from '../types/index';
import { validateExternalUrl } from '../utils/urlValidator';

export function createProxyRouter(): Router {
  const router = Router();

  /**
   * POST /api/proxy-image
   * Proxy download external images to avoid CORS issues
   * Protected against SSRF attacks
   */
  router.post('/proxy-image', async (req: Request, res: Response) => {
    try {
      const { url } = req.body as ProxyImageRequest;

      if (!url) {
        res.status(400).json({ error: 'Missing url parameter' });
        return;
      }

      // Validate URL against SSRF attacks
      const validationError = validateExternalUrl(url);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }

      // Fetch the image
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'image/*,*/*;q=0.8',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error: `Failed to fetch image: ${response.statusText}`,
        });
        return;
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.set('Content-Type', contentType);
      res.set('Content-Length', buffer.length.toString());
      res.set('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch {
      // Error details are not exposed to client for security
      res.status(500).json({ error: 'Failed to proxy image' });
    }
  });

  return router;
}
