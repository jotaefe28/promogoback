import User from '../src/models/User.js';

// Mock the database connection
jest.mock('../src/config/database.js', () => ({
  query: jest.fn(),
}));

describe('User Model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createUser', () => {
    it('should create a new user with hashed password', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
        userType: 'customer'
      };

      // Test that password is hashed
      const hashedData = await User.hashPassword(userData);
      expect(hashedData.password_hash).toBeDefined();
      expect(hashedData.password_hash).not.toBe(userData.password);
      expect(hashedData.password).toBeUndefined();
    });
  });

  describe('validatePassword', () => {
    it('should validate correct password', async () => {
      const password = 'password123';
      const hashedPassword = await User.hashPassword({ password });
      
      const isValid = await User.validatePassword(password, hashedPassword.password_hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'password123';
      const wrongPassword = 'wrongpassword';
      const hashedPassword = await User.hashPassword({ password });
      
      const isValid = await User.validatePassword(wrongPassword, hashedPassword.password_hash);
      expect(isValid).toBe(false);
    });
  });

  describe('validateUserData', () => {
    it('should validate correct user data', () => {
      const validData = {
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        userType: 'customer'
      };

      expect(() => User.validateUserData(validData)).not.toThrow();
    });

    it('should throw error for invalid email', () => {
      const invalidData = {
        email: 'invalid-email',
        firstName: 'John',
        lastName: 'Doe',
        userType: 'customer'
      };

      expect(() => User.validateUserData(invalidData)).toThrow();
    });
  });

  describe('sanitizeUserData', () => {
    it('should remove sensitive fields from user data', () => {
      const userData = {
        id: 1,
        email: 'test@example.com',
        password_hash: 'hashed_password',
        firstName: 'John',
        lastName: 'Doe',
        userType: 'customer',
        password_reset_token: 'token',
        verification_token: 'token'
      };

      const sanitized = User.sanitizeUserData(userData);

      expect(sanitized).not.toHaveProperty('password_hash');
      expect(sanitized).not.toHaveProperty('password_reset_token');
      expect(sanitized).not.toHaveProperty('verification_token');
      expect(sanitized).toHaveProperty('email');
      expect(sanitized).toHaveProperty('firstName');
    });
  });
});