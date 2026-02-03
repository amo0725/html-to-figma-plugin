import { isPrivateHost, validateExternalUrl } from './urlValidator';

describe('urlValidator', () => {
  describe('isPrivateHost', () => {
    it('should block localhost', () => {
      expect(isPrivateHost('localhost')).toBe(true);
      expect(isPrivateHost('LOCALHOST')).toBe(true);
    });

    it('should block loopback addresses', () => {
      expect(isPrivateHost('127.0.0.1')).toBe(true);
      expect(isPrivateHost('127.0.0.2')).toBe(true);
      expect(isPrivateHost('127.255.255.255')).toBe(true);
    });

    it('should block 0.0.0.0', () => {
      expect(isPrivateHost('0.0.0.0')).toBe(true);
    });

    it('should block IPv6 loopback', () => {
      expect(isPrivateHost('::1')).toBe(true);
      expect(isPrivateHost('[::1]')).toBe(true);
    });

    it('should block 10.x.x.x private range', () => {
      expect(isPrivateHost('10.0.0.1')).toBe(true);
      expect(isPrivateHost('10.255.255.255')).toBe(true);
    });

    it('should block 172.16-31.x.x private range', () => {
      expect(isPrivateHost('172.16.0.1')).toBe(true);
      expect(isPrivateHost('172.31.255.255')).toBe(true);
      expect(isPrivateHost('172.15.0.1')).toBe(false); // Not in range
      expect(isPrivateHost('172.32.0.1')).toBe(false); // Not in range
    });

    it('should block 192.168.x.x private range', () => {
      expect(isPrivateHost('192.168.0.1')).toBe(true);
      expect(isPrivateHost('192.168.255.255')).toBe(true);
    });

    it('should block link-local addresses (169.254.x.x)', () => {
      expect(isPrivateHost('169.254.0.1')).toBe(true);
      expect(isPrivateHost('169.254.169.254')).toBe(true);
    });

    it('should block cloud metadata endpoints', () => {
      expect(isPrivateHost('169.254.169.254')).toBe(true);
      expect(isPrivateHost('metadata.google.internal')).toBe(true);
      expect(isPrivateHost('metadata.goog')).toBe(true);
    });

    it('should allow public IP addresses', () => {
      expect(isPrivateHost('8.8.8.8')).toBe(false);
      expect(isPrivateHost('1.1.1.1')).toBe(false);
      expect(isPrivateHost('93.184.216.34')).toBe(false);
    });

    it('should allow public hostnames', () => {
      expect(isPrivateHost('example.com')).toBe(false);
      expect(isPrivateHost('google.com')).toBe(false);
      expect(isPrivateHost('cdn.example.com')).toBe(false);
    });
  });

  describe('validateExternalUrl', () => {
    it('should return null for valid external URLs', () => {
      expect(validateExternalUrl('https://example.com/image.png')).toBeNull();
      expect(validateExternalUrl('http://cdn.example.com/file.jpg')).toBeNull();
      expect(validateExternalUrl('https://images.unsplash.com/photo.jpg')).toBeNull();
    });

    it('should reject invalid URL format', () => {
      expect(validateExternalUrl('not-a-url')).toBe('Invalid URL format');
      expect(validateExternalUrl('')).toBe('Invalid URL format');
      expect(validateExternalUrl('://missing-protocol.com')).toBe('Invalid URL format');
    });

    it('should reject non-HTTP protocols', () => {
      expect(validateExternalUrl('ftp://example.com/file.jpg')).toBe(
        'Invalid protocol: only http and https are allowed'
      );
      expect(validateExternalUrl('file:///etc/passwd')).toBe(
        'Invalid protocol: only http and https are allowed'
      );
      expect(validateExternalUrl('javascript:alert(1)')).toBe(
        'Invalid protocol: only http and https are allowed'
      );
    });

    it('should reject localhost URLs', () => {
      expect(validateExternalUrl('http://localhost/api')).toBe(
        'Access to internal/private addresses is not allowed'
      );
      expect(validateExternalUrl('http://127.0.0.1:8080/admin')).toBe(
        'Access to internal/private addresses is not allowed'
      );
    });

    it('should reject private IP URLs', () => {
      expect(validateExternalUrl('http://10.0.0.1/secret')).toBe(
        'Access to internal/private addresses is not allowed'
      );
      expect(validateExternalUrl('http://192.168.1.1/router')).toBe(
        'Access to internal/private addresses is not allowed'
      );
      expect(validateExternalUrl('http://172.16.0.1/internal')).toBe(
        'Access to internal/private addresses is not allowed'
      );
    });

    it('should reject cloud metadata URLs', () => {
      expect(validateExternalUrl('http://169.254.169.254/latest/meta-data/')).toBe(
        'Access to internal/private addresses is not allowed'
      );
      expect(validateExternalUrl('http://metadata.google.internal/computeMetadata/')).toBe(
        'Access to internal/private addresses is not allowed'
      );
    });
  });
});
