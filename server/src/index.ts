import { createApp, VERSION } from './app';
import { startCleanup } from './store/captureStore';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3333;

// Create app components
const { app, server, wss } = createApp();

// Start automatic cleanup
startCleanup();

// Start server (only when not in test mode)
if (process.env.NODE_ENV !== 'test') {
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
}

export { app, server, wss };
