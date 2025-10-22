import express from 'express';
import BusinessController from '../controllers/businessController.js';
import { validateRequest } from '../middleware/validation.js';
import { authenticateToken, requireRole, optionalAuth } from '../middleware/auth.js';
import { rateLimitApi } from '../middleware/rateLimiter.js';
import {
  businessIdValidator,
  getBusinessesValidator,
  createBusinessValidator,
  updateBusinessValidator,
  nearbyBusinessesValidator,
  businessStatsValidator,
  updateBusinessStatusValidator,
  uploadImageValidator,
  myBusinessesValidator
} from '../validators/businessValidators.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Businesses
 *   description: Gestión de negocios
 */

/**
 * @swagger
 * /api/businesses:
 *   get:
 *     summary: Obtener lista de negocios
 *     tags: [Businesses]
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
 *         name: category
 *         schema:
 *           type: string
 *           enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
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
 *         description: Lista de negocios
 */
router.get('/',
  optionalAuth,
  rateLimitApi,
  validateRequest(getBusinessesValidator, 'query'),
  BusinessController.getBusinesses
);

/**
 * @swagger
 * /api/businesses/{id}:
 *   get:
 *     summary: Obtener negocio por ID
 *     tags: [Businesses]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Datos del negocio
 *       404:
 *         description: Negocio no encontrado
 */
router.get('/:id',
  optionalAuth,
  rateLimitApi,
  validateRequest(businessIdValidator, 'params'),
  BusinessController.getBusinessById
);

/**
 * @swagger
 * /api/businesses:
 *   post:
 *     summary: Crear nuevo negocio
 *     tags: [Businesses]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - description
 *               - category
 *               - address
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 1000
 *               category:
 *                 type: string
 *                 enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *               address:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 200
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               website:
 *                 type: string
 *                 format: uri
 *               openingHours:
 *                 type: object
 *               socialMedia:
 *                 type: object
 *     responses:
 *       201:
 *         description: Negocio creado exitosamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 */
router.post('/',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  validateRequest(createBusinessValidator),
  BusinessController.createBusiness
);

/**
 * @swagger
 * /api/businesses/{id}:
 *   put:
 *     summary: Actualizar negocio
 *     tags: [Businesses]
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
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 1000
 *               category:
 *                 type: string
 *                 enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *               address:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 200
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               website:
 *                 type: string
 *                 format: uri
 *               openingHours:
 *                 type: object
 *               socialMedia:
 *                 type: object
 *     responses:
 *       200:
 *         description: Negocio actualizado exitosamente
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.put('/:id',
  authenticateToken,
  validateRequest(businessIdValidator, 'params'),
  validateRequest(updateBusinessValidator),
  BusinessController.updateBusiness
);

/**
 * @swagger
 * /api/businesses/{id}:
 *   delete:
 *     summary: Eliminar negocio
 *     tags: [Businesses]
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
 *         description: Negocio eliminado exitosamente
 *       404:
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.delete('/:id',
  authenticateToken,
  validateRequest(businessIdValidator, 'params'),
  BusinessController.deleteBusiness
);

/**
 * @swagger
 * /api/businesses/{id}/status:
 *   patch:
 *     summary: Actualizar estado de negocio (Solo Admin)
 *     tags: [Businesses]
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
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/status',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(businessIdValidator, 'params'),
  validateRequest(updateBusinessStatusValidator),
  BusinessController.updateBusinessStatus
);

/**
 * @swagger
 * /api/businesses/{id}/images:
 *   post:
 *     summary: Subir imágenes del negocio
 *     tags: [Businesses]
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - images
 *             properties:
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Imágenes subidas exitosamente
 *       400:
 *         description: Archivos inválidos
 *       404:
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 */
// TODO: Implementar uploadImages
/*
router.post('/:id/images',
  authenticateToken,
  validateRequest(businessIdValidator, 'params'),
  validateRequest(uploadImageValidator),
  BusinessController.uploadImages
);
*/

/**
 * @swagger
 * /api/businesses/nearby:
 *   get:
 *     summary: Obtener negocios cercanos
 *     tags: [Businesses]
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema:
 *           type: number
 *           minimum: -90
 *           maximum: 90
 *       - in: query
 *         name: lon
 *         required: true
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
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [restaurants, retail, services, health, beauty, fitness, entertainment, education, automotive, real_estate, technology, travel, finance, other]
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *     responses:
 *       200:
 *         description: Negocios cercanos encontrados
 *       400:
 *         description: Parámetros inválidos
 */
router.get('/nearby',
  optionalAuth,
  rateLimitApi,
  validateRequest(nearbyBusinessesValidator, 'query'),
  BusinessController.getNearbyBusinesses
);

/**
 * @swagger
 * /api/businesses/{id}/stats:
 *   get:
 *     summary: Obtener estadísticas del negocio
 *     tags: [Businesses]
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
 *           enum: [7d, 30d, 90d, 1y]
 *           default: 30d
 *     responses:
 *       200:
 *         description: Estadísticas del negocio
 *       404:
 *         description: Negocio no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/:id/stats',
  authenticateToken,
  validateRequest(businessIdValidator, 'params'),
  validateRequest(businessStatsValidator, 'query'),
  BusinessController.getBusinessStats
);

/**
 * @swagger
 * /api/businesses/my:
 *   get:
 *     summary: Obtener mis negocios
 *     tags: [Businesses]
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
 *     responses:
 *       200:
 *         description: Lista de mis negocios
 *       401:
 *         description: No autorizado
 */
router.get('/my',
  authenticateToken,
  requireRole(['business_owner', 'admin']),
  rateLimitApi,
  validateRequest(myBusinessesValidator, 'query'),
  BusinessController.getMyBusinesses
);

/**
 * @swagger
 * /api/businesses/categories:
 *   get:
 *     summary: Obtener categorías de negocios
 *     tags: [Businesses]
 *     responses:
 *       200:
 *         description: Lista de categorías disponibles
 */
router.get('/categories',
  rateLimitApi,
  BusinessController.getCategories
);

/**
 * @swagger
 * /api/businesses/featured:
 *   get:
 *     summary: Obtener negocios destacados
 *     tags: [Businesses]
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
 *         description: Negocios destacados
 */
// TODO: Implementar getFeaturedBusinesses
/*
router.get('/featured',
  optionalAuth,
  rateLimitApi,
  BusinessController.getFeaturedBusinesses
);
*/

export default router;