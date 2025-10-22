import express from 'express';
import PromotionController from '../controllers/promotionController.js';
import { validateRequest } from '../middleware/validation.js';
import { authenticateToken, requireRole, optionalAuth } from '../middleware/auth.js';
import { rateLimitApi } from '../middleware/rateLimiter.js';
import {
  promotionIdValidator,
  getPromotionsValidator,
  createPromotionValidator,
  updatePromotionValidator,
  promotionsByBusinessValidator,
  promotionStatsValidator,
  updatePromotionStatusValidator,
  updatePromotionFeaturedValidator,
  myPromotionsValidator,
  featuredPromotionsValidator,
  clonePromotionValidator
} from '../validators/promotionValidators.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Promotions
 *   description: Gestión de promociones
 */

/**
 * @swagger
 * /api/promotions:
 *   get:
 *     summary: Obtener lista de promociones
 *     tags: [Promotions]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: businessId
 *         schema:
 *           type: string
 *       - in: query
 *         name: promotionType
 *         schema:
 *           type: string
 *           enum: [limited_time, flash_sale, loyalty, seasonal, clearance, welcome, bulk]
 *       - in: query
 *         name: discountType
 *         schema:
 *           type: string
 *           enum: [percentage, fixed_amount, buy_x_get_y, free_item]
 *       - in: query
 *         name: targetAudience
 *         schema:
 *           type: string
 *           enum: [all, new_customers, returning_customers, vip_customers, students, seniors]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *           minimum: -90
 *           maximum: 90
 *       - in: query
 *         name: lon
 *         schema:
 *           type: number
 *           minimum: -180
 *           maximum: 180
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *           minimum: 0.1
 *           maximum: 100
 *           default: 10
 *     responses:
 *       200:
 *         description: Lista de promociones
 */
router.get('/',
  optionalAuth,
  rateLimitApi,
  validateRequest(getPromotionsValidator, 'query'),
  PromotionController.getPromotions
);

/**
 * @swagger
 * /api/promotions/{id}:
 *   get:
 *     summary: Obtener promoción por ID
 *     tags: [Promotions]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Datos de la promoción
 *       404:
 *         description: Promoción no encontrada
 */
router.get('/:id',
  optionalAuth,
  rateLimitApi,
  validateRequest(promotionIdValidator, 'params'),
  PromotionController.getPromotionById
);

/**
 * @swagger
 * /api/promotions:
 *   post:
 *     summary: Crear nueva promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - businessId
 *               - title
 *               - description
 *               - discountType
 *               - discountValue
 *               - promotionType
 *               - expiresAt
 *             properties:
 *               businessId:
 *                 type: string
 *               title:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 minLength: 20
 *                 maxLength: 2000
 *               discountType:
 *                 type: string
 *                 enum: [percentage, fixed_amount, buy_x_get_y, free_item]
 *               discountValue:
 *                 type: number
 *                 minimum: 0
 *               promotionType:
 *                 type: string
 *                 enum: [limited_time, flash_sale, loyalty, seasonal, clearance, welcome, bulk]
 *               targetAudience:
 *                 type: string
 *                 enum: [all, new_customers, returning_customers, vip_customers, students, seniors]
 *                 default: all
 *               minPurchaseAmount:
 *                 type: number
 *                 minimum: 0
 *                 default: 0
 *               maxDiscountAmount:
 *                 type: number
 *                 minimum: 0
 *               maxUsages:
 *                 type: integer
 *                 minimum: 1
 *                 default: 100
 *               maxUsagesPerUser:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               termsAndConditions:
 *                 type: string
 *                 maxLength: 2000
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 maxItems: 10
 *               buyXGetY:
 *                 type: object
 *                 properties:
 *                   buyQuantity:
 *                     type: integer
 *                     minimum: 1
 *                   getQuantity:
 *                     type: integer
 *                     minimum: 1
 *     responses:
 *       201:
 *         description: Promoción creada exitosamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 */
router.post('/',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(createPromotionValidator),
  PromotionController.createPromotion
);

/**
 * @swagger
 * /api/promotions/{id}:
 *   put:
 *     summary: Actualizar promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 minLength: 20
 *                 maxLength: 2000
 *               discountType:
 *                 type: string
 *                 enum: [percentage, fixed_amount, buy_x_get_y, free_item]
 *               discountValue:
 *                 type: number
 *                 minimum: 0
 *               promotionType:
 *                 type: string
 *                 enum: [limited_time, flash_sale, loyalty, seasonal, clearance, welcome, bulk]
 *               targetAudience:
 *                 type: string
 *                 enum: [all, new_customers, returning_customers, vip_customers, students, seniors]
 *               minPurchaseAmount:
 *                 type: number
 *                 minimum: 0
 *               maxDiscountAmount:
 *                 type: number
 *                 minimum: 0
 *               maxUsages:
 *                 type: integer
 *                 minimum: 1
 *               maxUsagesPerUser:
 *                 type: integer
 *                 minimum: 1
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               termsAndConditions:
 *                 type: string
 *                 maxLength: 2000
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 maxItems: 10
 *     responses:
 *       200:
 *         description: Promoción actualizada exitosamente
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.put('/:id',
  authenticateToken,
  validateRequest(promotionIdValidator, 'params'),
  validateRequest(updatePromotionValidator),
  PromotionController.updatePromotion
);

/**
 * @swagger
 * /api/promotions/{id}:
 *   delete:
 *     summary: Eliminar promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Promoción eliminada exitosamente
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.delete('/:id',
  authenticateToken,
  validateRequest(promotionIdValidator, 'params'),
  PromotionController.deletePromotion
);

/**
 * @swagger
 * /api/promotions/{id}/status:
 *   patch:
 *     summary: Actualizar estado de promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - isActive
 *             properties:
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estado actualizado exitosamente
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/status',
  authenticateToken,
  validateRequest(promotionIdValidator, 'params'),
  validateRequest(updatePromotionStatusValidator),
  PromotionController.updatePromotionStatus
);

/**
 * @swagger
 * /api/promotions/{id}/featured:
 *   patch:
 *     summary: Actualizar estado destacado de promoción (Solo Admin)
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - isFeatured
 *             properties:
 *               isFeatured:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estado destacado actualizado exitosamente
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
// TODO: Implementar updatePromotionFeatured
/*
router.patch('/:id/featured',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(promotionIdValidator, 'params'),
  validateRequest(updatePromotionFeaturedValidator),
  PromotionController.updatePromotionFeatured
);
*/

/**
 * @swagger
 * /api/promotions/business/{businessId}:
 *   get:
 *     summary: Obtener promociones por negocio
 *     tags: [Promotions]
 *     parameters:
 *       - in: path
 *         name: businessId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Promociones del negocio
 *       404:
 *         description: Negocio no encontrado
 */
router.get('/business/:businessId',
  optionalAuth,
  rateLimitApi,
  validateRequest(promotionsByBusinessValidator, 'params'),
  PromotionController.getPromotionsByBusiness
);

/**
 * @swagger
 * /api/promotions/{id}/stats:
 *   get:
 *     summary: Obtener estadísticas de la promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 1y, all]
 *           default: 30d
 *     responses:
 *       200:
 *         description: Estadísticas de la promoción
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/:id/stats',
  authenticateToken,
  validateRequest(promotionIdValidator, 'params'),
  validateRequest(promotionStatsValidator, 'query'),
  PromotionController.getPromotionStats
);

/**
 * @swagger
 * /api/promotions/my:
 *   get:
 *     summary: Obtener mis promociones
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *       - in: query
 *         name: businessId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, expired, all]
 *           default: all
 *     responses:
 *       200:
 *         description: Lista de mis promociones
 *       401:
 *         description: No autorizado
 */
router.get('/my',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  rateLimitApi,
  validateRequest(myPromotionsValidator, 'query'),
  PromotionController.getMyPromotions
);

/**
 * @swagger
 * /api/promotions/featured:
 *   get:
 *     summary: Obtener promociones destacadas
 *     tags: [Promotions]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 20
 *           default: 10
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *     responses:
 *       200:
 *         description: Promociones destacadas
 */
router.get('/featured',
  optionalAuth,
  rateLimitApi,
  validateRequest(featuredPromotionsValidator, 'query'),
  PromotionController.getFeaturedPromotions
);

/**
 * @swagger
 * /api/promotions/{id}/claim:
 *   post:
 *     summary: Reclamar promoción (generar cupón)
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Cupón generado exitosamente
 *       400:
 *         description: Promoción no disponible para reclamar
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 */
router.post('/:id/claim',
  authenticateToken,
  requireRole(['customer']),
  rateLimitApi,
  validateRequest(promotionIdValidator, 'params'),
  PromotionController.claimPromotion
);

/**
 * @swagger
 * /api/promotions/{id}/clone:
 *   post:
 *     summary: Clonar promoción
 *     tags: [Promotions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 100
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Promoción clonada exitosamente
 *       404:
 *         description: Promoción no encontrada
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.post('/:id/clone',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(promotionIdValidator, 'params'),
  validateRequest(clonePromotionValidator),
  PromotionController.clonePromotion
);

export default router;