/**
 * URL validation utilities to prevent SSRF attacks
 */

// Private/internal IP ranges that should be blocked
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

// Regex patterns for private IP ranges
const PRIVATE_IP_PATTERNS = [
  /^10\./, // 10.0.0.0/8
  /^172\.(1[6-9]|2[0-9]|3[01])\./, // 172.16.0.0/12
  /^192\.168\./, // 192.168.0.0/16
  /^169\.254\./, // Link-local 169.254.0.0/16
  /^127\./, // Loopback 127.0.0.0/8
  /^0\./, // 0.0.0.0/8
  /^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\./, // Carrier-grade NAT 100.64.0.0/10
  /^198\.1[89]\./, // Benchmark testing 198.18.0.0/15
  /^fc[0-9a-f]{2}:/i, // IPv6 unique local fc00::/7
  /^fd[0-9a-f]{2}:/i, // IPv6 unique local fd00::/8
  /^fe80:/i, // IPv6 link-local
];

// Cloud metadata endpoints
const METADATA_HOSTNAMES = new Set([
  '169.254.169.254', // AWS, GCP, Azure metadata
  'metadata.google.internal',
  'metadata.goog',
]);

/**
 * Check if a hostname is a private/internal address
 */
export function isPrivateHost(hostname: string): boolean {
  const lowerHostname = hostname.toLowerCase();

  // Check blocked hostnames
  if (BLOCKED_HOSTNAMES.has(lowerHostname)) {
    return true;
  }

  // Check cloud metadata endpoints
  if (METADATA_HOSTNAMES.has(lowerHostname)) {
    return true;
  }

  // Check private IP patterns
  for (const pattern of PRIVATE_IP_PATTERNS) {
    if (pattern.test(hostname)) {
      return true;
    }
  }

  return false;
}

/**
 * Validate URL for safe external fetching
 * Returns null if valid, error message if invalid
 */
export function validateExternalUrl(url: string): string | null {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    return 'Invalid URL format';
  }

  // Only allow HTTP and HTTPS
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return 'Invalid protocol: only http and https are allowed';
  }

  // Block private/internal hosts
  if (isPrivateHost(parsedUrl.hostname)) {
    return 'Access to internal/private addresses is not allowed';
  }

  return null;
}
