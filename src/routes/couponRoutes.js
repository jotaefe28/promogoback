import express from 'express';
import CouponController from '../controllers/couponController.js';
import { validateRequest } from '../middleware/validation.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { rateLimitApi, rateLimitStrict } from '../middleware/rateLimiter.js';
import {
  couponIdValidator,
  couponCodeValidator,
  getCouponsValidator,
  createCouponValidator,
  bulkCreateCouponsValidator,
  updateCouponValidator,
  validateCouponValidator,
  useCouponValidator,
  myCouponsValidator,
  couponsByBusinessValidator,
  couponStatsValidator,
  cancelCouponValidator,
  extendCouponValidator,
  resendCouponValidator,
  transferCouponValidator
} from '../validators/couponValidators.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Coupons
 *   description: Gestión de cupones
 */

/**
 * @swagger
 * /api/coupons:
 *   get:
 *     summary: Obtener lista de cupones (Solo Admin)
 *     tags: [Coupons]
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
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: businessId
 *         schema:
 *           type: string
 *       - in: query
 *         name: promotionId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, used, expired, cancelled]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Lista de cupones
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/',
  authenticateToken,
  requireRole(['admin']),
  rateLimitApi,
  validateRequest(getCouponsValidator, 'query'),
  CouponController.getCoupons
);

/**
 * @swagger
 * /api/coupons/{id}:
 *   get:
 *     summary: Obtener cupón por ID
 *     tags: [Coupons]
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
 *         description: Datos del cupón
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 */
router.get('/:id',
  authenticateToken,
  rateLimitApi,
  validateRequest(couponIdValidator, 'params'),
  CouponController.getCouponById
);

/**
 * @swagger
 * /api/coupons:
 *   post:
 *     summary: Crear nuevo cupón
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - businessId
 *               - promotionId
 *               - expiresAt
 *             properties:
 *               userId:
 *                 type: string
 *               businessId:
 *                 type: string
 *               promotionId:
 *                 type: string
 *               code:
 *                 type: string
 *                 description: Opcional, se genera automáticamente si no se proporciona
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               metadata:
 *                 type: object
 *                 properties:
 *                   source:
 *                     type: string
 *                     enum: [promotion_claim, admin_issued, loyalty_reward, referral_bonus, campaign]
 *                   campaignId:
 *                     type: string
 *                   notes:
 *                     type: string
 *                     maxLength: 500
 *     responses:
 *       201:
 *         description: Cupón creado exitosamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 */
router.post('/',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(createCouponValidator),
  CouponController.createCoupon
);

/**
 * @swagger
 * /api/coupons/bulk:
 *   post:
 *     summary: Crear cupones en lote (Solo Admin)
 *     tags: [Coupons]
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
 *               - promotionId
 *               - userIds
 *               - expiresAt
 *             properties:
 *               businessId:
 *                 type: string
 *               promotionId:
 *                 type: string
 *               userIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 minItems: 1
 *                 maxItems: 1000
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               metadata:
 *                 type: object
 *     responses:
 *       201:
 *         description: Cupones creados exitosamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.post('/bulk',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(bulkCreateCouponsValidator),
  CouponController.bulkCreateCoupons
);

/**
 * @swagger
 * /api/coupons/{id}:
 *   put:
 *     summary: Actualizar cupón
 *     tags: [Coupons]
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
 *               status:
 *                 type: string
 *                 enum: [active, used, expired, cancelled]
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               metadata:
 *                 type: object
 *     responses:
 *       200:
 *         description: Cupón actualizado exitosamente
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.put('/:id',
  authenticateToken,
  validateRequest(couponIdValidator, 'params'),
  validateRequest(updateCouponValidator),
  CouponController.updateCoupon
);

/**
 * @swagger
 * /api/coupons/{id}:
 *   delete:
 *     summary: Eliminar cupón
 *     tags: [Coupons]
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
 *         description: Cupón eliminado exitosamente
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.delete('/:id',
  authenticateToken,
  validateRequest(couponIdValidator, 'params'),
  CouponController.deleteCoupon
);

/**
 * @swagger
 * /api/coupons/validate:
 *   post:
 *     summary: Validar cupón antes de usar
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - businessId
 *             properties:
 *               code:
 *                 type: string
 *                 pattern: "^[A-Z0-9]{8}$"
 *               businessId:
 *                 type: string
 *               userId:
 *                 type: string
 *               orderAmount:
 *                 type: number
 *                 minimum: 0
 *     responses:
 *       200:
 *         description: Cupón válido
 *       400:
 *         description: Cupón inválido o expirado
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 */
router.post('/validate',
  authenticateToken,
  rateLimitApi,
  validateRequest(validateCouponValidator),
  CouponController.validateCoupon
);

/**
 * @swagger
 * /api/coupons/use:
 *   post:
 *     summary: Usar cupón
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - businessId
 *               - userId
 *               - orderAmount
 *             properties:
 *               code:
 *                 type: string
 *                 pattern: "^[A-Z0-9]{8}$"
 *               businessId:
 *                 type: string
 *               userId:
 *                 type: string
 *               orderAmount:
 *                 type: number
 *                 minimum: 0
 *               orderDetails:
 *                 type: object
 *                 properties:
 *                   orderId:
 *                     type: string
 *                   items:
 *                     type: array
 *                   paymentMethod:
 *                     type: string
 *                     enum: [cash, card, digital_wallet, bank_transfer, other]
 *     responses:
 *       200:
 *         description: Cupón usado exitosamente
 *       400:
 *         description: Cupón inválido o ya usado
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 */
router.post('/use',
  authenticateToken,
  rateLimitStrict,
  validateRequest(useCouponValidator),
  CouponController.useCoupon
);

/**
 * @swagger
 * /api/coupons/my:
 *   get:
 *     summary: Obtener mis cupones
 *     tags: [Coupons]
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
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, used, expired, cancelled]
 *       - in: query
 *         name: businessId
 *         schema:
 *           type: string
 *       - in: query
 *         name: expired
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Lista de mis cupones
 *       401:
 *         description: No autorizado
 */
router.get('/my',
  authenticateToken,
  requireRole(['customer']),
  rateLimitApi,
  validateRequest(myCouponsValidator, 'query'),
  CouponController.getMyCoupons
);

/**
 * @swagger
 * /api/coupons/business/{businessId}:
 *   get:
 *     summary: Obtener cupones por negocio
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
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
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, used, expired, cancelled]
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Cupones del negocio
 *       404:
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/business/:businessId',
  authenticateToken,
  rateLimitApi,
  validateRequest(couponsByBusinessValidator, 'params'),
  CouponController.getCouponsByBusiness
);

/**
 * @swagger
 * /api/coupons/stats:
 *   get:
 *     summary: Obtener estadísticas de cupones
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 1y, all]
 *           default: 30d
 *       - in: query
 *         name: businessId
 *         schema:
 *           type: string
 *       - in: query
 *         name: promotionId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Estadísticas de cupones
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/stats',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  rateLimitApi,
  validateRequest(couponStatsValidator, 'query'),
  CouponController.getCouponStats
);

/**
 * @swagger
 * /api/coupons/{id}/cancel:
 *   patch:
 *     summary: Cancelar cupón
 *     tags: [Coupons]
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
 *               - reason
 *             properties:
 *               reason:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Cupón cancelado exitosamente
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/cancel',
  authenticateToken,
  validateRequest(couponIdValidator, 'params'),
  validateRequest(cancelCouponValidator),
  CouponController.cancelCoupon
);

/**
 * @swagger
 * /api/coupons/{id}/extend:
 *   patch:
 *     summary: Extender fecha de expiración del cupón
 *     tags: [Coupons]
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
 *               - newExpirationDate
 *             properties:
 *               newExpirationDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Fecha de expiración extendida exitosamente
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/extend',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(couponIdValidator, 'params'),
  validateRequest(extendCouponValidator),
  CouponController.extendCoupon
);

/**
 * @swagger
 * /api/coupons/{id}/resend:
 *   post:
 *     summary: Reenviar cupón al usuario
 *     tags: [Coupons]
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
 *               method:
 *                 type: string
 *                 enum: [email, sms, push]
 *                 default: email
 *     responses:
 *       200:
 *         description: Cupón reenviado exitosamente
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.post('/:id/resend',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(couponIdValidator, 'params'),
  validateRequest(resendCouponValidator),
  CouponController.resendCoupon
);

/**
 * @swagger
 * /api/coupons/{id}/transfer:
 *   patch:
 *     summary: Transferir cupón a otro usuario
 *     tags: [Coupons]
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
 *               - newUserId
 *             properties:
 *               newUserId:
 *                 type: string
 *               reason:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Cupón transferido exitosamente
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/transfer',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(couponIdValidator, 'params'),
  validateRequest(transferCouponValidator),
  CouponController.transferCoupon
);

/**
 * @swagger
 * /api/coupons/code/{code}:
 *   get:
 *     summary: Obtener cupón por código
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         schema:
 *           type: string
 *           pattern: "^[A-Z0-9]{8}$"
 *     responses:
 *       200:
 *         description: Datos del cupón
 *       404:
 *         description: Cupón no encontrado
 *       401:
 *         description: No autorizado
 */
router.get('/code/:code',
  authenticateToken,
  rateLimitApi,
  validateRequest(couponCodeValidator, 'params'),
  CouponController.getCouponByCode
);

export default router;