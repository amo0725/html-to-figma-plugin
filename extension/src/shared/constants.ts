export const SERVER_URL = 'http://localhost:3333';

export const DEFAULT_CAPTURE_OPTIONS = {
  includeImages: true,
  includeSVGs: true,
  detectAutoLayout: true,
  detectComponents: false,
  capturePseudoElements: true,
  maxDepth: 20,
  maxNodes: 3000,
  captureMode: 'visible' as const,
};

export const SKIP_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'meta',
  'link',
  'head',
  'br',
  'wbr',
  'template',
  'slot',
]);

export const SEMANTIC_NAMES: Record<string, string> = {
  nav: 'Navigation',
  header: 'Header',
  footer: 'Footer',
  main: 'Main Content',
  section: 'Section',
  article: 'Article',
  aside: 'Sidebar',
  form: 'Form',
  button: 'Button',
  a: 'Link',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  h4: 'Heading 4',
  h5: 'Heading 5',
  h6: 'Heading 6',
  p: 'Paragraph',
  ul: 'List',
  ol: 'Numbered List',
  li: 'List Item',
  img: 'Image',
  input: 'Input',
  textarea: 'Textarea',
  select: 'Select',
  table: 'Table',
  video: 'Video',
};
