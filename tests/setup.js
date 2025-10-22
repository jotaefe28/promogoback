// Test setup file - runs before all tests

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
process.env.DB_HOST = 'localhost';
process.env.DB_USER = 'test';
process.env.DB_PASSWORD = 'test';
process.env.DB_NAME = 'promogo_test';
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6379';

// Global test helpers
global.console = {
  ...console,
  // Suppress console.log in tests unless needed
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock external services
jest.mock('../src/config/cloudinary.js', () => ({
  uploader: {
    upload: jest.fn().mockResolvedValue({
      public_id: 'test_image_id',
      secure_url: 'https://test.cloudinary.com/image.jpg'
    }),
    destroy: jest.fn().mockResolvedValue({ result: 'ok' })
  }
}));

jest.mock('../src/config/redis.js', () => ({
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn()
}));

// Setup test database connection mock
const mockDbConnection = {
  query: jest.fn(),
  execute: jest.fn(),
  end: jest.fn()
};

jest.mock('../src/config/database.js', () => mockDbConnection);

// Make mock available globally for tests
global.mockDb = mockDbConnection;