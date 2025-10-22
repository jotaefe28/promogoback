import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Configuración de niveles de log personalizados
 */
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4
};

/**
 * Colores para diferentes niveles de log
 */
const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white'
};

winston.addColors(logColors);

/**
 * Formato personalizado para logs
 */
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}${info.stack ? '\\n' + info.stack : ''}`
  )
);

/**
 * Formato para archivos (sin colores)
 */
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

/**
 * Configuración de transportes
 */
const transports = [
  // Console transport para desarrollo
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
    format: logFormat,
    handleExceptions: true,
    handleRejections: true
  }),

  // Archivo de errores
  new DailyRotateFile({
    filename: 'logs/error-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    level: 'error',
    format: fileFormat,
    maxSize: process.env.LOG_MAX_SIZE || '20m',
    maxFiles: process.env.LOG_MAX_FILES || '14d',
    handleExceptions: true,
    handleRejections: true
  }),

  // Archivo de logs combinados
  new DailyRotateFile({
    filename: 'logs/combined-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    format: fileFormat,
    maxSize: process.env.LOG_MAX_SIZE || '20m',
    maxFiles: process.env.LOG_MAX_FILES || '14d'
  }),

  // Archivo de logs HTTP (para requests)
  new DailyRotateFile({
    filename: 'logs/http-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    level: 'http',
    format: fileFormat,
    maxSize: process.env.LOG_MAX_SIZE || '20m',
    maxFiles: process.env.LOG_MAX_FILES || '7d'
  })
];

/**
 * Crear instancia de logger
 */
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  levels: logLevels,
  format: fileFormat,
  defaultMeta: { service: 'promogo-backend' },
  transports,
  exitOnError: false
});

/**
 * Middleware de logging para Express
 */
export const httpLogger = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress,
      userId: req.user?.id || 'anonymous'
    };
    
    if (res.statusCode >= 400) {
      logger.error('HTTP Request Error', logData);
    } else {
      logger.http('HTTP Request', logData);
    }
  });
  
  next();
};

/**
 * Logger para errores de autenticación
 */
export const authLogger = {
  loginAttempt: (email, ip, success = false) => {
    logger.info('Login attempt', {
      email,
      ip,
      success,
      timestamp: new Date().toISOString()
    });
  },
  
  loginFailure: (email, ip, reason) => {
    logger.warn('Login failure', {
      email,
      ip,
      reason,
      timestamp: new Date().toISOString()
    });
  },
  
  tokenRefresh: (userId, ip) => {
    logger.info('Token refresh', {
      userId,
      ip,
      timestamp: new Date().toISOString()
    });
  },
  
  logout: (userId, ip) => {
    logger.info('User logout', {
      userId,
      ip,
      timestamp: new Date().toISOString()
    });
  },
  
  passwordReset: (email, ip) => {
    logger.info('Password reset request', {
      email,
      ip,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Logger para operaciones de negocio
 */
export const businessLogger = {
  promotionCreated: (businessId, promotionId, userId) => {
    logger.info('Promotion created', {
      businessId,
      promotionId,
      userId,
      timestamp: new Date().toISOString()
    });
  },
  
  couponGenerated: (promotionId, userId, couponCode) => {
    logger.info('Coupon generated', {
      promotionId,
      userId,
      couponCode,
      timestamp: new Date().toISOString()
    });
  },
  
  couponRedeemed: (couponCode, businessId, userId) => {
    logger.info('Coupon redeemed', {
      couponCode,
      businessId,
      userId,
      timestamp: new Date().toISOString()
    });
  },
  
  businessRegistered: (businessId, userId) => {
    logger.info('Business registered', {
      businessId,
      userId,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Logger para errores de seguridad
 */
export const securityLogger = {
  rateLimitExceeded: (ip, endpoint, count) => {
    logger.warn('Rate limit exceeded', {
      ip,
      endpoint,
      count,
      timestamp: new Date().toISOString()
    });
  },
  
  suspiciousActivity: (userId, ip, activity, details) => {
    logger.warn('Suspicious activity detected', {
      userId,
      ip,
      activity,
      details,
      timestamp: new Date().toISOString()
    });
  },
  
  accountLocked: (userId, email, ip, attempts) => {
    logger.error('Account locked due to failed attempts', {
      userId,
      email,
      ip,
      attempts,
      timestamp: new Date().toISOString()
    });
  },
  
  invalidToken: (token, ip, endpoint) => {
    logger.warn('Invalid token attempt', {
      token: token?.substring(0, 10) + '...',
      ip,
      endpoint,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Logger para base de datos
 */
export const dbLogger = {
  connectionError: (error) => {
    logger.error('Database connection error', {
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });
  },
  
  queryError: (query, error, params) => {
    logger.error('Database query error', {
      query: query.substring(0, 100) + '...',
      error: error.message,
      paramsCount: params?.length || 0,
      timestamp: new Date().toISOString()
    });
  },
  
  slowQuery: (query, duration, params) => {
    logger.warn('Slow database query detected', {
      query: query.substring(0, 100) + '...',
      duration: `${duration}ms`,
      paramsCount: params?.length || 0,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Función para log de performance
 */
export const performanceLogger = {
  apiResponse: (endpoint, duration, statusCode) => {
    const level = duration > 1000 ? 'warn' : 'info';
    logger[level]('API Performance', {
      endpoint,
      duration: `${duration}ms`,
      statusCode,
      timestamp: new Date().toISOString()
    });
  },
  
  cacheHit: (key, type = 'redis') => {
    logger.debug('Cache hit', {
      key,
      type,
      timestamp: new Date().toISOString()
    });
  },
  
  cacheMiss: (key, type = 'redis') => {
    logger.debug('Cache miss', {
      key,
      type,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Logger para servicios externos
 */
export const serviceLogger = {
  external: (service, operation, responseTime, success, error = null) => {
    const level = success ? 'info' : 'error';
    logger[level]('External Service', {
      service,
      operation,
      responseTime: responseTime ? `${responseTime}ms` : '0ms',
      success,
      error: error?.message || error,
      timestamp: new Date().toISOString()
    });
  },
  
  upload: (filename, size, success, error = null) => {
    const level = success ? 'info' : 'error';
    logger[level]('File Upload', {
      filename,
      size: size ? `${size} bytes` : 'unknown',
      success,
      error: error?.message || error,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Stream para Morgan (si se usa)
 */
export const morganStream = {
  write: (message) => {
    logger.http(message.trim());
  }
};

/**
 * Función para crear logs estructurados
 */
export const createLogEntry = (level, message, metadata = {}) => {
  logger[level](message, {
    ...metadata,
    timestamp: new Date().toISOString(),
    service: 'promogo-backend'
  });
};

/**
 * Función para capturar excepciones no manejadas
 */
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    error: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });
  
  // Dar tiempo para escribir logs antes de salir
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', {
    reason: reason?.message || reason,
    stack: reason?.stack,
    promise: promise.toString(),
    timestamp: new Date().toISOString()
  });
});

export default logger;