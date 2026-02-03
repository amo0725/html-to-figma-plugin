import { logger } from './logger';

describe('logger', () => {
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;

  beforeEach(() => {
    console.log = jest.fn();
    console.error = jest.fn();
    console.warn = jest.fn();
  });

  afterEach(() => {
    console.log = originalLog;
    console.error = originalError;
    console.warn = originalWarn;
  });

  describe('in test environment', () => {
    it('info should not log in test mode', () => {
      logger.info('test message');
      expect(console.log).not.toHaveBeenCalled();
    });

    it('error should not log in test mode', () => {
      logger.error('test error');
      expect(console.error).not.toHaveBeenCalled();
    });

    it('debug should not log in test mode', () => {
      logger.debug('test debug');
      expect(console.log).not.toHaveBeenCalled();
    });

    it('warn should not log in test mode', () => {
      logger.warn('test warning');
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
