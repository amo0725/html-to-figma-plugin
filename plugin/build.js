const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const isWatch = process.argv.includes('--watch');

// Build main code (runs in Figma sandbox)
async function buildCode() {
  const options = {
    entryPoints: ['src/code.ts'],
    bundle: true,
    outfile: 'dist/code.js',
    platform: 'browser',
    target: 'es2017',
    format: 'esm',
    minify: false,
    sourcemap: false,
  };

  if (isWatch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log('Watching code.ts...');
  } else {
    await esbuild.build(options);
    console.log('Built code.js');
  }
}

// Build UI (runs in iframe)
async function buildUI() {
  const options = {
    entryPoints: ['src/ui.ts'],
    bundle: true,
    outfile: 'dist/ui.js',
    platform: 'browser',
    target: 'es2020',
    format: 'iife',
    minify: !isWatch,
    sourcemap: false,
  };

  if (isWatch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log('Watching ui.ts...');
  } else {
    await esbuild.build(options);
    console.log('Built ui.js');
  }

  // Bundle HTML with inlined JS and CSS
  bundleHTML();
}

// Bundle HTML with inline scripts
function bundleHTML() {
  const htmlTemplate = fs.readFileSync('src/ui.html', 'utf-8');
  const css = fs.readFileSync('src/ui.css', 'utf-8');
  let js = '';

  try {
    js = fs.readFileSync('dist/ui.js', 'utf-8');
  } catch {
    // JS not built yet
  }

  const html = htmlTemplate
    .replace('/* CSS_PLACEHOLDER */', css)
    .replace('/* JS_PLACEHOLDER */', js);

  fs.writeFileSync('dist/ui.html', html);
  console.log('Built ui.html');
}

// Ensure dist directory exists
if (!fs.existsSync('dist')) {
  fs.mkdirSync('dist');
}

// Copy manifest
fs.copyFileSync('manifest.json', 'dist/manifest.json');
console.log('Copied manifest.json');

// Build
Promise.all([buildCode(), buildUI()]).then(() => {
  if (isWatch) {
    // Watch for HTML/CSS changes
    fs.watch('src', (eventType, filename) => {
      if (filename === 'ui.html' || filename === 'ui.css') {
        bundleHTML();
      }
    });
    console.log('\nPlugin build complete. Watching for changes...');
  } else {
    console.log('\nPlugin build complete!');
  }
});
