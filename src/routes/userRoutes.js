import express from 'express';
import UserController from '../controllers/userController.js';
import { validateRequest } from '../middleware/validation.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { rateLimitApi } from '../middleware/rateLimiter.js';
import {
  userIdValidator,
  getUsersValidator,
  updateUserValidator,
  updateUserStatusValidator,
  uploadAvatarValidator,
  userStatsValidator
} from '../validators/userValidators.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: Gestión de usuarios
 */

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Obtener lista de usuarios (Solo Admin)
 *     tags: [Users]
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
 *         name: userType
 *         schema:
 *           type: string
 *           enum: [customer, business_owner, admin]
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
 *     responses:
 *       200:
 *         description: Lista de usuarios
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/',
  authenticateToken,
  requireRole(['admin']),
  rateLimitApi,
  validateRequest(getUsersValidator, 'query'),
  UserController.getUsers
);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Obtener usuario por ID
 *     tags: [Users]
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
 *         description: Datos del usuario
 *       404:
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 */
router.get('/:id',
  authenticateToken,
  rateLimitApi,
  validateRequest(userIdValidator, 'params'),
  UserController.getUserById
);

/**
 * @swagger
 * /api/users/{id}:
 *   put:
 *     summary: Actualizar usuario
 *     tags: [Users]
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
 *               firstName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               preferences:
 *                 type: object
 *     responses:
 *       200:
 *         description: Usuario actualizado exitosamente
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 */
router.put('/:id',
  authenticateToken,
  validateRequest(userIdValidator, 'params'),
  validateRequest(updateUserValidator),
  UserController.updateUser
);

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     summary: Eliminar usuario (Solo Admin)
 *     tags: [Users]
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
 *         description: Usuario eliminado exitosamente
 *       404:
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.delete('/:id',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(userIdValidator, 'params'),
  UserController.deleteUser
);

/**
 * @swagger
 * /api/users/{id}/status:
 *   patch:
 *     summary: Actualizar estado de usuario (Solo Admin)
 *     tags: [Users]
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
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.patch('/:id/status',
  authenticateToken,
  requireRole(['admin']),
  validateRequest(userIdValidator, 'params'),
  validateRequest(updateUserStatusValidator),
  UserController.updateUserStatus
);

/**
 * @swagger
 * /api/users/{id}/avatar:
 *   post:
 *     summary: Subir avatar de usuario
 *     tags: [Users]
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
 *               - avatar
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Avatar subido exitosamente
 *       400:
 *         description: Archivo inválido
 *       404:
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 */
router.post('/:id/avatar',
  authenticateToken,
  validateRequest(userIdValidator, 'params'),
  validateRequest(uploadAvatarValidator),
  UserController.uploadAvatar
);

/**
 * @swagger
 * /api/users/{id}/avatar:
 *   delete:
 *     summary: Eliminar avatar de usuario
 *     tags: [Users]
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
 *         description: Avatar eliminado exitosamente
 *       404:
 *         description: Usuario no encontrado
 *       401:
 *         description: No autorizado
 */
router.delete('/:id/avatar',
  authenticateToken,
  validateRequest(userIdValidator, 'params'),
  UserController.deleteAvatar
);

/**
 * @swagger
 * /api/users/stats:
 *   get:
 *     summary: Obtener estadísticas de usuarios (Solo Admin)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 1y]
 *           default: 30d
 *     responses:
 *       200:
 *         description: Estadísticas de usuarios
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/stats',
  authenticateToken,
  requireRole(['admin']),
  rateLimitApi,
  validateRequest(userStatsValidator, 'query'),
  UserController.getUserStats
);

/**
 * @swagger
 * /api/users/search:
 *   get:
 *     summary: Buscar usuarios (Solo Admin)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 2
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [email, name, phone]
 *           default: name
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Resultados de búsqueda
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/search',
  authenticateToken,
  requireRole(['admin']),
  rateLimitApi,
  UserController.searchUsers
);

/**
 * @swagger
 * /api/users/export:
 *   get:
 *     summary: Exportar usuarios a CSV (Solo Admin)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, xlsx]
 *           default: csv
 *       - in: query
 *         name: userType
 *         schema:
 *           type: string
 *           enum: [customer, business_owner, admin]
 *     responses:
 *       200:
 *         description: Archivo de exportación
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Acceso denegado
 */
router.get('/export',
  authenticateToken,
  requireRole(['admin']),
  UserController.exportUsers
);

export default router;