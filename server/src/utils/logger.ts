/**
 * Simple logger utility
 * In production, this could be replaced with a proper logging library
 */

const isDevelopment = process.env.NODE_ENV !== 'production';
const isTest = process.env.NODE_ENV === 'test';

export const logger = {
  info: (...args: unknown[]): void => {
    if (!isTest) {
      console.log(...args);
    }
  },

  error: (...args: unknown[]): void => {
    if (!isTest) {
      console.error(...args);
    }
  },

  debug: (...args: unknown[]): void => {
    if (isDevelopment && !isTest) {
      console.log('[DEBUG]', ...args);
    }
  },

  warn: (...args: unknown[]): void => {
    if (!isTest) {
      console.warn(...args);
    }
  },
};
