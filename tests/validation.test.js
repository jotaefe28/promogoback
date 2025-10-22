import { validateRequest } from '../src/middleware/validationMiddleware.js';
import Joi from 'joi';

describe('Validation Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      body: {},
      query: {},
      params: {}
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    next = jest.fn();
  });

  describe('validateRequest', () => {
    it('should call next() for valid data', () => {
      const schema = Joi.object({
        email: Joi.string().email().required(),
        name: Joi.string().required()
      });

      req.body = {
        email: 'test@example.com',
        name: 'John Doe'
      };

      const middleware = validateRequest(schema);
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 400 for invalid data', () => {
      const schema = Joi.object({
        email: Joi.string().email().required(),
        name: Joi.string().required()
      });

      req.body = {
        email: 'invalid-email',
        // name is missing
      };

      const middleware = validateRequest(schema);
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'Validation error'
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should validate query parameters when source is specified', () => {
      const schema = Joi.object({
        page: Joi.number().min(1).required()
      });

      req.query = {
        page: '1'
      };

      const middleware = validateRequest(schema, 'query');
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    it('should validate path parameters when source is specified', () => {
      const schema = Joi.object({
        id: Joi.string().pattern(/^\d+$/).required()
      });

      req.params = {
        id: '123'
      };

      const middleware = validateRequest(schema, 'params');
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });
  });
});