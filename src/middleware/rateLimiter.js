import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redisClient from '../config/redis.js';
import logger, { securityLogger } from '../utils/logger.js';

/**
 * Configuraciones de rate limiting específicas por endpoint
 */

/**
 * Rate limiter general para todas las rutas
 */
export const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // 100 requests por ventana
  message: {
    success: false,
    message: 'Demasiadas solicitudes, intenta más tarde.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true, // Incluir headers rate limit info
  legacyHeaders: false, // Deshabilitar headers X-RateLimit-*
  store: new RedisStore({
    prefix: 'rl:general:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    // Usar IP del usuario o ID de usuario si está autenticado
    return req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(
      req.ip,
      req.path,
      parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
      'exceeded'
    );

    res.status(429).json({
      success: false,
      message: 'Demasiadas solicitudes, intenta más tarde.',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter estricto para autenticación
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 5, // 5 intentos por ventana
  message: {
    success: false,
    message: 'Demasiados intentos de autenticación, intenta más tarde.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:auth:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    // Para auth, usar tanto IP como email si está disponible
    const email = req.body?.email || '';
    return email ? `email:${email}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(
      req.ip,
      req.path,
      parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 5,
      'exceeded'
    );

    res.status(429).json({
      success: false,
      message: 'Demasiados intentos de autenticación. Tu cuenta puede estar temporalmente bloqueada.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  },
  skip: (req) => {
    // Permitir refresh token sin límite estricto
    return req.path.includes('/refresh');
  }
});

/**
 * Rate limiter para registro de usuarios
 */
export const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 3, // 3 registros por hora por IP
  message: {
    success: false,
    message: 'Demasiados registros desde esta IP, intenta más tarde.',
    code: 'REGISTRATION_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:register:',
    client: redisClient
  }),
  keyGenerator: (req) => `ip:${req.ip}`,
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(req.ip, '/register', 3, 'exceeded');

    res.status(429).json({
      success: false,
      message: 'Demasiados registros desde esta IP. Intenta más tarde.',
      code: 'REGISTRATION_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter para reset de contraseñas
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 3, // 3 intentos por hora
  message: {
    success: false,
    message: 'Demasiados intentos de reset de contraseña, intenta más tarde.',
    code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:password_reset:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    const email = req.body?.email || '';
    return email ? `email:${email}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(req.ip, '/password-reset', 3, 'exceeded');

    res.status(429).json({
      success: false,
      message: 'Demasiados intentos de reset de contraseña. Intenta más tarde.',
      code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter para generación de cupones
 */
export const couponLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutos
  max: 10, // 10 cupones por usuario cada 5 minutos
  message: {
    success: false,
    message: 'Demasiados cupones generados, intenta más tarde.',
    code: 'COUPON_GENERATION_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:coupon:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    return req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(req.ip, '/coupons/generate', 10, 'exceeded');

    res.status(429).json({
      success: false,
      message: 'Has generado demasiados cupones. Espera unos minutos antes de generar más.',
      code: 'COUPON_GENERATION_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  },
  skip: (req) => {
    // Los admins no tienen límite
    return req.user?.role === 'admin';
  }
});

/**
 * Rate limiter para búsquedas
 */
export const searchLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 20, // 20 búsquedas por minuto
  message: {
    success: false,
    message: 'Demasiadas búsquedas, intenta más tarde.',
    code: 'SEARCH_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:search:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    return req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Demasiadas búsquedas. Espera un momento antes de buscar nuevamente.',
      code: 'SEARCH_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter para uploads de archivos
 */
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10, // 10 uploads por 15 minutos
  message: {
    success: false,
    message: 'Demasiados uploads, intenta más tarde.',
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:upload:',
    client: redisClient
  }),
  keyGenerator: (req) => {
    return req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Demasiados archivos subidos. Intenta más tarde.',
      code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter para endpoints de administración
 */
export const adminLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 100, // 100 requests por minuto para admins
  message: {
    success: false,
    message: 'Demasiadas solicitudes administrativas, intenta más tarde.',
    code: 'ADMIN_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:admin:',
    client: redisClient
  }),
  keyGenerator: (req) => `admin:${req.user.id}`,
  handler: (req, res) => {
    securityLogger.rateLimitExceeded(req.ip, req.path, 100, 'exceeded');

    res.status(429).json({
      success: false,
      message: 'Demasiadas solicitudes administrativas. Intenta más tarde.',
      code: 'ADMIN_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

/**
 * Rate limiter flexible basado en parámetros
 */
export const createFlexibleLimiter = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000,
    max = 100,
    prefix = 'rl:custom:',
    message = 'Demasiadas solicitudes, intenta más tarde.',
    code = 'RATE_LIMIT_EXCEEDED',
    keyGenerator = null,
    skip = null
  } = options;

  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message,
      code
    },
    standardHeaders: true,
    legacyHeaders: false,
    store: new RedisStore({
      prefix,
      client: redisClient
    }),
    keyGenerator: keyGenerator || ((req) => {
      return req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
    }),
    handler: (req, res) => {
      securityLogger.rateLimitExceeded(req.ip, req.path, max, 'exceeded');

      res.status(429).json({
        success: false,
        message,
        code,
        retryAfter: Math.round(req.rateLimit.resetTime / 1000)
      });
    },
    skip
  });
};

/**
 * Middleware para limpiar límites de rate limiting (usado tras login exitoso)
 */
export const clearRateLimit = async (req, res, next) => {
  try {
    const email = req.body?.email;
    const ip = req.ip;

    if (email) {
      // Limpiar límites por email
      const emailKey = `rl:auth:email:${email}`;
      await redisClient.del(emailKey);
    }

    // Limpiar límites por IP para auth
    const ipKey = `rl:auth:ip:${ip}`;
    await redisClient.del(ipKey);

    next();
  } catch (error) {
    logger.error('Error limpiando rate limits:', error.message);
    next(); // Continuar aunque falle la limpieza
  }
};

/**
 * Middleware para obtener información actual de rate limiting
 */
export const getRateLimitInfo = async (req, res, next) => {
  try {
    const key = req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`;
    
    // Obtener información de diferentes límites
    const limits = await Promise.all([
      redisClient.get(`rl:general:${key}`),
      redisClient.get(`rl:auth:${key}`),
      redisClient.get(`rl:search:${key}`),
      redisClient.get(`rl:coupon:${key}`)
    ]);

    req.rateLimitInfo = {
      general: limits[0] || 0,
      auth: limits[1] || 0,
      search: limits[2] || 0,
      coupon: limits[3] || 0
    };

    next();
  } catch (error) {
    logger.error('Error obteniendo info de rate limits:', error.message);
    req.rateLimitInfo = {};
    next();
  }
};

/**
 * Middleware para bloquear IPs sospechosas temporalmente
 */
export const suspiciousIPBlocker = async (req, res, next) => {
  try {
    const ip = req.ip;
    const blockKey = `blocked_ip:${ip}`;
    
    const isBlocked = await redisClient.get(blockKey);
    
    if (isBlocked) {
      securityLogger.suspiciousActivity(
        null,
        ip,
        'blocked_ip_access_attempt',
        { endpoint: req.path, method: req.method }
      );

      return res.status(403).json({
        success: false,
        message: 'Acceso denegado. IP temporalmente bloqueada.',
        code: 'IP_BLOCKED'
      });
    }

    next();
  } catch (error) {
    logger.error('Error verificando IP bloqueada:', error.message);
    next(); // Continuar en caso de error
  }
};

/**
 * Función para bloquear IP temporalmente
 */
export const blockIP = async (ip, duration = 3600) => {
  try {
    const blockKey = `blocked_ip:${ip}`;
    await redisClient.setEx(blockKey, duration, 'blocked');
    
    securityLogger.suspiciousActivity(
      null,
      ip,
      'ip_blocked',
      { duration, reason: 'suspicious_activity' }
    );

    return true;
  } catch (error) {
    logger.error('Error bloqueando IP:', error.message);
    return false;
  }
};

// Alias para compatibilidad
export const rateLimitAuth = authLimiter;
export const rateLimitApi = generalLimiter;
export const rateLimitStrict = adminLimiter;

export default {
  generalLimiter,
  authLimiter,
  rateLimitAuth,
  rateLimitApi,
  rateLimitStrict,
  registrationLimiter,
  passwordResetLimiter,
  couponLimiter,
  searchLimiter,
  uploadLimiter,
  adminLimiter,
  createFlexibleLimiter,
  clearRateLimit,
  getRateLimitInfo,
  suspiciousIPBlocker,
  blockIP
};