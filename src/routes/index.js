import express from 'express';
// import authRoutes from './authRoutes.js';
// import userRoutes from './userRoutes.js';
// import businessRoutes from './businessRoutes.js';
// import promotionRoutes from './promotionRoutes.js';
// import couponRoutes from './couponRoutes.js';
import basicRoutes from './basic.js';

const router = express.Router();

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *   schemas:
 *     Error:
 *       type: object
 *       required:
 *         - success
 *         - message
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: Error message
 *         errors:
 *           type: array
 *           items:
 *             type: object
 *         stack:
 *           type: string
 *           description: Stack trace (only in development)
 *     Success:
 *       type: object
 *       required:
 *         - success
 *         - message
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: Operation completed successfully
 *         data:
 *           type: object
 *           description: Response data
 *     PaginatedResponse:
 *       type: object
 *       required:
 *         - success
 *         - data
 *         - pagination
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         data:
 *           type: array
 *           description: Array of items
 *         pagination:
 *           type: object
 *           properties:
 *             page:
 *               type: integer
 *               example: 1
 *             limit:
 *               type: integer
 *               example: 20
 *             total:
 *               type: integer
 *               example: 100
 *             totalPages:
 *               type: integer
 *               example: 5
 *             hasNext:
 *               type: boolean
 *               example: true
 *             hasPrev:
 *               type: boolean
 *               example: false
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         email:
 *           type: string
 *           format: email
 *           example: user@example.com
 *         firstName:
 *           type: string
 *           example: John
 *         lastName:
 *           type: string
 *           example: Doe
 *         userType:
 *           type: string
 *           enum: [customer, business_owner, admin]
 *           example: customer
 *         phone:
 *           type: string
 *           example: +1234567890
 *         dateOfBirth:
 *           type: string
 *           format: date
 *           example: 1990-01-01
 *         avatar:
 *           type: string
 *           format: uri
 *           example: https://example.com/avatar.jpg
 *         isActive:
 *           type: boolean
 *           example: true
 *         isVerified:
 *           type: boolean
 *           example: true
 *         preferences:
 *           type: object
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     Business:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         name:
 *           type: string
 *           example: Example Restaurant
 *         description:
 *           type: string
 *           example: Best restaurant in town
 *         category:
 *           type: string
 *           enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *           example: restaurants
 *         address:
 *           type: string
 *           example: 123 Main St, City, State
 *         latitude:
 *           type: number
 *           example: 40.7128
 *         longitude:
 *           type: number
 *           example: -74.0060
 *         phone:
 *           type: string
 *           example: +1234567890
 *         email:
 *           type: string
 *           format: email
 *           example: business@example.com
 *         website:
 *           type: string
 *           format: uri
 *           example: https://example.com
 *         images:
 *           type: array
 *           items:
 *             type: string
 *             format: uri
 *         openingHours:
 *           type: object
 *         socialMedia:
 *           type: object
 *         isActive:
 *           type: boolean
 *           example: true
 *         isVerified:
 *           type: boolean
 *           example: true
 *         ownerId:
 *           type: integer
 *           example: 1
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     Promotion:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         businessId:
 *           type: integer
 *           example: 1
 *         title:
 *           type: string
 *           example: 50% Off All Items
 *         description:
 *           type: string
 *           example: Get 50% discount on all items this weekend
 *         discountType:
 *           type: string
 *           enum: [percentage, fixed_amount, buy_x_get_y, free_item]
 *           example: percentage
 *         discountValue:
 *           type: number
 *           example: 50
 *         promotionType:
 *           type: string
 *           enum: [limited_time, flash_sale, loyalty, seasonal, clearance, welcome, bulk]
 *           example: limited_time
 *         targetAudience:
 *           type: string
 *           enum: [all, new_customers, returning_customers, vip_customers, students, seniors]
 *           example: all
 *         minPurchaseAmount:
 *           type: number
 *           example: 0
 *         maxDiscountAmount:
 *           type: number
 *           example: 100
 *         maxUsages:
 *           type: integer
 *           example: 100
 *         maxUsagesPerUser:
 *           type: integer
 *           example: 1
 *         usageCount:
 *           type: integer
 *           example: 5
 *         startsAt:
 *           type: string
 *           format: date-time
 *         expiresAt:
 *           type: string
 *           format: date-time
 *         termsAndConditions:
 *           type: string
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *         buyXGetY:
 *           type: object
 *           properties:
 *             buyQuantity:
 *               type: integer
 *             getQuantity:
 *               type: integer
 *         isActive:
 *           type: boolean
 *           example: true
 *         isFeatured:
 *           type: boolean
 *           example: false
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     Coupon:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         code:
 *           type: string
 *           example: ABC12345
 *         userId:
 *           type: integer
 *           example: 1
 *         businessId:
 *           type: integer
 *           example: 1
 *         promotionId:
 *           type: integer
 *           example: 1
 *         status:
 *           type: string
 *           enum: [active, used, expired, cancelled]
 *           example: active
 *         usedAt:
 *           type: string
 *           format: date-time
 *         expiresAt:
 *           type: string
 *           format: date-time
 *         metadata:
 *           type: object
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [System]
 *     responses:
 *       200:
 *         description: System is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: System is healthy
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 uptime:
 *                   type: number
 *                   example: 12345.67
 *                 environment:
 *                   type: string
 *                   example: production
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'System is healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

/**
 * @swagger
 * /api:
 *   get:
 *     summary: API information
 *     tags: [System]
 *     responses:
 *       200:
 *         description: API information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: PromoGo API v1.0.0
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 *                 documentation:
 *                   type: string
 *                   example: /api-docs
 */
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'PromoGo API v1.0.0',
    version: '1.0.0',
    documentation: '/api-docs',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      businesses: '/api/businesses',
      promotions: '/api/promotions',
      coupons: '/api/coupons'
    }
  });
});

// Configurar rutas básicas (temporalmente comentadas las otras)
router.use('/', basicRoutes);
// router.use('/auth', authRoutes);
// router.use('/users', userRoutes);
// router.use('/businesses', businessRoutes);
// router.use('/promotions', promotionRoutes);
// router.use('/coupons', couponRoutes);

// Manejo de rutas no encontradas
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: {
      auth: '/api/auth',
      users: '/api/users',
      businesses: '/api/businesses',
      promotions: '/api/promotions',
      coupons: '/api/coupons',
      health: '/api/health',
      docs: '/api-docs'
    }
  });
});

export default router;