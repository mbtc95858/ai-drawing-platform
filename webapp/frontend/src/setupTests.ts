import '@testing-library/jest-dom';

// Mock toast function
(global as any).toast = {
  success: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  warning: jest.fn(),
};

// Mock fetch
(global as any).fetch = jest.fn();

// Mock console methods to reduce noise in tests
(global as any).console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
};