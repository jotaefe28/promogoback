import { verifyAccessToken, extractTokenFromHeader, isTokenBlacklisted } from '../utils/jwt.js';
import { User } from '../models/index.js';
import redisClient from '../config/redis.js';
import logger, { authLogger, securityLogger } from '../utils/logger.js';

/**
 * Middleware de autenticación JWT
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token de acceso requerido',
        code: 'TOKEN_REQUIRED'
      });
    }

    // Verificar si el token está en blacklist
    const isBlacklisted = await isTokenBlacklisted(token, redisClient);
    if (isBlacklisted) {
      securityLogger.invalidToken(token, req.ip, req.path);
      return res.status(401).json({
        success: false,
        message: 'Token inválido o revocado',
        code: 'TOKEN_BLACKLISTED'
      });
    }

    // Verificar y decodificar token
    const decoded = verifyAccessToken(token);

    // Verificar que el usuario aún existe y está activo
    const user = await User.findById(decoded.id);
    if (!user) {
      securityLogger.invalidToken(token, req.ip, req.path);
      return res.status(401).json({
        success: false,
        message: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      });
    }

    if (!user.isActive) {
      securityLogger.invalidToken(token, req.ip, req.path);
      return res.status(401).json({
        success: false,
        message: 'Cuenta desactivada',
        code: 'ACCOUNT_DISABLED'
      });
    }

    // Agregar información del usuario a la request
    req.user = user;
    req.token = token;

    next();
  } catch (error) {
    securityLogger.invalidToken(req.headers.authorization, req.ip, req.path);
    
    if (error.message === 'Token expirado') {
      return res.status(401).json({
        success: false,
        message: 'Token expirado',
        code: 'TOKEN_EXPIRED'
      });
    }

    if (error.message === 'Token inválido') {
      return res.status(401).json({
        success: false,
        message: 'Token inválido',
        code: 'TOKEN_INVALID'
      });
    }

    logger.error('Error en middleware de autenticación:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Error de autenticación',
      code: 'AUTH_ERROR'
    });
  }
};

/**
 * Middleware de autenticación opcional
 * No falla si no hay token, pero lo valida si existe
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      // No hay token, continuar sin usuario
      req.user = null;
      return next();
    }

    // Verificar si el token está en blacklist
    const isBlacklisted = await isTokenBlacklisted(token, redisClient);
    if (isBlacklisted) {
      req.user = null;
      return next();
    }

    try {
      // Verificar y decodificar token
      const decoded = verifyAccessToken(token);

      // Verificar que el usuario existe y está activo
      const user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = user;
        req.token = token;
      } else {
        req.user = null;
      }
    } catch (tokenError) {
      // Token inválido o expirado, continuar sin usuario
      req.user = null;
    }

    next();
  } catch (error) {
    logger.error('Error en middleware de autenticación opcional:', error.message);
    req.user = null;
    next();
  }
};

/**
 * Middleware de autorización por roles
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autenticación requerida',
        code: 'AUTH_REQUIRED'
      });
    }

    if (!roles.includes(req.user.role)) {
      securityLogger.suspiciousActivity(
        req.user.id,
        req.ip,
        'unauthorized_access_attempt',
        { requiredRoles: roles, userRole: req.user.role, endpoint: req.path }
      );

      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para acceder a este recurso',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

/**
 * Middleware para verificar email verificado
 */
export const requireEmailVerified = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Autenticación requerida',
      code: 'AUTH_REQUIRED'
    });
  }

  if (!req.user.emailVerified) {
    return res.status(403).json({
      success: false,
      message: 'Email no verificado. Verifica tu email para continuar.',
      code: 'EMAIL_NOT_VERIFIED'
    });
  }

  next();
};

/**
 * Middleware para verificar propiedad de recurso
 * Verifica que el usuario sea propietario del recurso o admin
 */
export const requireOwnership = (resourceUserIdField = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autenticación requerida',
        code: 'AUTH_REQUIRED'
      });
    }

    // Los admins pueden acceder a cualquier recurso
    if (req.user.role === 'admin') {
      return next();
    }

    // Obtener el ID del usuario propietario del recurso
    const resourceUserId = req.body[resourceUserIdField] || 
                          req.params[resourceUserIdField] || 
                          req.query[resourceUserIdField];

    if (!resourceUserId) {
      return res.status(400).json({
        success: false,
        message: 'ID de usuario del recurso requerido',
        code: 'RESOURCE_USER_ID_REQUIRED'
      });
    }

    if (parseInt(resourceUserId) !== req.user.id) {
      securityLogger.suspiciousActivity(
        req.user.id,
        req.ip,
        'ownership_violation_attempt',
        { 
          resourceUserId, 
          requestingUserId: req.user.id, 
          endpoint: req.path 
        }
      );

      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para acceder a este recurso',
        code: 'RESOURCE_OWNERSHIP_REQUIRED'
      });
    }

    next();
  };
};

/**
 * Middleware para verificar propiedad de negocio
 */
export const requireBusinessOwnership = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autenticación requerida',
        code: 'AUTH_REQUIRED'
      });
    }

    // Los admins pueden acceder a cualquier negocio
    if (req.user.role === 'admin') {
      return next();
    }

    const businessId = req.params.businessId || req.body.businessId || req.params.id;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        message: 'ID de negocio requerido',
        code: 'BUSINESS_ID_REQUIRED'
      });
    }

    // Verificar que el usuario sea propietario del negocio
    const { Business } = await import('../models/index.js');
    const business = await Business.findById(businessId);

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Negocio no encontrado',
        code: 'BUSINESS_NOT_FOUND'
      });
    }

    if (business.userId !== req.user.id) {
      securityLogger.suspiciousActivity(
        req.user.id,
        req.ip,
        'business_ownership_violation',
        { 
          businessId, 
          businessOwnerId: business.userId, 
          requestingUserId: req.user.id 
        }
      );

      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para administrar este negocio',
        code: 'BUSINESS_OWNERSHIP_REQUIRED'
      });
    }

    req.business = business;
    next();
  } catch (error) {
    logger.error('Error en middleware de propiedad de negocio:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error verificando permisos',
      code: 'PERMISSION_CHECK_ERROR'
    });
  }
};

/**
 * Middleware para verificar límite de cuentas por IP
 */
export const checkAccountLimit = async (req, res, next) => {
  try {
    const ip = req.ip;
    const timeWindow = 24 * 60 * 60; // 24 horas en segundos
    const maxAccounts = 5; // Máximo 5 cuentas por IP por día

    const key = `account_limit:${ip}`;
    const current = await redisClient.incr(key);

    if (current === 1) {
      await redisClient.expire(key, timeWindow);
    }

    if (current > maxAccounts) {
      securityLogger.suspiciousActivity(
        null,
        ip,
        'account_limit_exceeded',
        { attempts: current, limit: maxAccounts }
      );

      return res.status(429).json({
        success: false,
        message: 'Límite de cuentas por IP excedido. Intenta más tarde.',
        code: 'ACCOUNT_LIMIT_EXCEEDED'
      });
    }

    next();
  } catch (error) {
    logger.error('Error verificando límite de cuentas:', error.message);
    // Continuar en caso de error de Redis
    next();
  }
};

/**
 * Middleware para verificar intentos de login fallidos
 */
export const checkLoginAttempts = async (req, res, next) => {
  try {
    const { email } = req.body;
    const ip = req.ip;
    
    if (!email) {
      return next();
    }

    const emailKey = `login_attempts:email:${email}`;
    const ipKey = `login_attempts:ip:${ip}`;
    
    const [emailAttempts, ipAttempts] = await Promise.all([
      redisClient.get(emailKey),
      redisClient.get(ipKey)
    ]);

    const maxEmailAttempts = 5;
    const maxIpAttempts = 20;

    if (parseInt(emailAttempts) >= maxEmailAttempts) {
      securityLogger.accountLocked(null, email, ip, emailAttempts);
      return res.status(429).json({
        success: false,
        message: 'Cuenta temporalmente bloqueada por múltiples intentos fallidos',
        code: 'ACCOUNT_TEMPORARILY_LOCKED'
      });
    }

    if (parseInt(ipAttempts) >= maxIpAttempts) {
      securityLogger.suspiciousActivity(
        null,
        ip,
        'ip_login_limit_exceeded',
        { attempts: ipAttempts, limit: maxIpAttempts }
      );

      return res.status(429).json({
        success: false,
        message: 'Demasiados intentos de login desde esta IP',
        code: 'IP_TEMPORARILY_BLOCKED'
      });
    }

    next();
  } catch (error) {
    logger.error('Error verificando intentos de login:', error.message);
    next();
  }
};

/**
 * Middleware para registrar intento de login fallido
 */
export const recordFailedLogin = async (email, ip) => {
  try {
    const emailKey = `login_attempts:email:${email}`;
    const ipKey = `login_attempts:ip:${ip}`;
    const ttl = 15 * 60; // 15 minutos

    await Promise.all([
      redisClient.incr(emailKey),
      redisClient.incr(ipKey)
    ]);

    await Promise.all([
      redisClient.expire(emailKey, ttl),
      redisClient.expire(ipKey, ttl)
    ]);

    authLogger.loginFailure(email, ip, 'invalid_credentials');
  } catch (error) {
    logger.error('Error registrando intento fallido:', error.message);
  }
};

/**
 * Middleware para limpiar intentos de login exitoso
 */
export const clearLoginAttempts = async (email, ip) => {
  try {
    const emailKey = `login_attempts:email:${email}`;
    const ipKey = `login_attempts:ip:${ip}`;

    await Promise.all([
      redisClient.del(emailKey),
      redisClient.del(ipKey)
    ]);
  } catch (error) {
    logger.error('Error limpiando intentos de login:', error.message);
  }
};

// Alias para compatibilidad
export const authenticateToken = authenticate;
export const requireRole = authorize;

export default {
  authenticate,
  authenticateToken,
  optionalAuth,
  authorize,
  requireRole,
  requireEmailVerified,
  requireOwnership,
  requireBusinessOwnership,
  checkAccountLimit,
  checkLoginAttempts,
  recordFailedLogin,
  clearLoginAttempts
};