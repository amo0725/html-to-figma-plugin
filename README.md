# HTML to Figma Plugin

Convert any webpage into editable Figma designs. A local-first solution that captures DOM structures and computed styles from Chrome, then rebuilds them as native Figma layers.

## Features

- **DOM Capture**: Traverse and extract complete DOM tree with computed styles
- **Style Mapping**: Convert CSS properties to Figma equivalents (colors, borders, shadows, typography)
- **Text Handling**: Smart text sizing with proper alignment and wrapping behavior
- **Local Processing**: Everything runs on your machine - no cloud services, zero latency, zero cost

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Chrome Extension│────▶│  Local Server   │◀────│  Figma Plugin   │
│ (DOM Capture)   │     │  (Data Relay)   │     │ (Node Builder)  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

1. **Chrome Extension**: Captures DOM structure and computed styles from any webpage
2. **Local Server**: Node.js server that relays capture data between extension and plugin
3. **Figma Plugin**: Rebuilds the design tree as native Figma frames, text, and shapes

## Project Structure

```
html-to-figma/
├── extension/          # Chrome Extension (Manifest V3)
│   └── src/
│       ├── content/    # DOM walker & style extraction
│       ├── popup/      # Extension UI
│       └── background/ # Service worker
├── server/             # Local Server (Express + TypeScript)
│   └── src/
│       ├── routes/     # API endpoints
│       └── store/      # In-memory capture storage
├── plugin/             # Figma Plugin
│   └── src/
│       ├── code.ts     # Main thread (node builders)
│       └── ui.ts       # Plugin UI
└── shared/             # Shared TypeScript types
    └── types/
```

## Installation

### Prerequisites

- Node.js 18+
- Chrome browser
- Figma desktop app

### Setup

```bash
# Install dependencies for all packages
./scripts/install.ps1

# Or manually:
cd server && npm install
cd ../extension && npm install
cd ../plugin && npm install
```

### Development

```bash
# Start all services (server + watchers)
./scripts/dev.ps1

# Or manually:
cd server && npm run dev      # Start local server on :3333
cd extension && npm run build # Build extension
cd plugin && npm run build    # Build plugin
```

### Loading the Extension

1. Open Chrome and go to `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" and select the `extension/dist` folder

### Loading the Plugin

1. Open Figma desktop app
2. Go to Plugins → Development → Import plugin from manifest
3. Select `plugin/dist/manifest.json`

## Usage

1. Start the local server (`npm run dev` in server/)
2. Navigate to any webpage in Chrome
3. Click the extension icon and capture the page
4. Open Figma and run the plugin
5. Select the capture and import

## Tech Stack

- **Extension**: TypeScript, Chrome Extension Manifest V3
- **Server**: Node.js, Express, TypeScript
- **Plugin**: TypeScript, Figma Plugin API
- **Build**: esbuild, webpack

## License

MIT
