import logger from '../utils/logger.js';

/**
 * Middleware centralizado para manejo de errores
 */

/**
 * Clase personalizada para errores de aplicación
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', isOperational = true) {
    super(message);
    
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Errores predefinidos comunes
 */
export const CommonErrors = {
  // Errores de autenticación y autorización
  UNAUTHORIZED: (message = 'No autorizado') => 
    new AppError(message, 401, 'UNAUTHORIZED'),
  
  FORBIDDEN: (message = 'Acceso denegado') => 
    new AppError(message, 403, 'FORBIDDEN'),
  
  TOKEN_EXPIRED: (message = 'Token expirado') => 
    new AppError(message, 401, 'TOKEN_EXPIRED'),
  
  TOKEN_INVALID: (message = 'Token inválido') => 
    new AppError(message, 401, 'TOKEN_INVALID'),
  
  // Errores de recursos
  NOT_FOUND: (resource = 'Recurso', message = null) => 
    new AppError(message || `${resource} no encontrado`, 404, 'NOT_FOUND'),
  
  ALREADY_EXISTS: (resource = 'Recurso', message = null) => 
    new AppError(message || `${resource} ya existe`, 409, 'ALREADY_EXISTS'),
  
  // Errores de validación
  VALIDATION_ERROR: (message = 'Error de validación', details = null) => {
    const error = new AppError(message, 400, 'VALIDATION_ERROR');
    error.details = details;
    return error;
  },
  
  INVALID_INPUT: (field = null, message = null) => 
    new AppError(
      message || `Datos inválidos${field ? ` para ${field}` : ''}`, 
      400, 
      'INVALID_INPUT'
    ),
  
  // Errores de negocio
  BUSINESS_RULE_VIOLATION: (message = 'Violación de regla de negocio') => 
    new AppError(message, 422, 'BUSINESS_RULE_VIOLATION'),
  
  INSUFFICIENT_PERMISSIONS: (message = 'Permisos insuficientes') => 
    new AppError(message, 403, 'INSUFFICIENT_PERMISSIONS'),
  
  RESOURCE_CONFLICT: (message = 'Conflicto con el estado del recurso') => 
    new AppError(message, 409, 'RESOURCE_CONFLICT'),
  
  // Errores de límites
  RATE_LIMIT_EXCEEDED: (message = 'Límite de solicitudes excedido') => 
    new AppError(message, 429, 'RATE_LIMIT_EXCEEDED'),
  
  QUOTA_EXCEEDED: (message = 'Cuota excedida') => 
    new AppError(message, 429, 'QUOTA_EXCEEDED'),
  
  // Errores de servidor
  DATABASE_ERROR: (message = 'Error de base de datos') => 
    new AppError(message, 500, 'DATABASE_ERROR'),
  
  EXTERNAL_SERVICE_ERROR: (service = 'servicio externo', message = null) => 
    new AppError(
      message || `Error en ${service}`, 
      502, 
      'EXTERNAL_SERVICE_ERROR'
    ),
  
  SERVICE_UNAVAILABLE: (message = 'Servicio no disponible') => 
    new AppError(message, 503, 'SERVICE_UNAVAILABLE'),
  
  // Errores de archivo
  FILE_TOO_LARGE: (maxSize = null, message = null) => 
    new AppError(
      message || `Archivo demasiado grande${maxSize ? `. Máximo ${maxSize}` : ''}`, 
      413, 
      'FILE_TOO_LARGE'
    ),
  
  INVALID_FILE_TYPE: (allowedTypes = null, message = null) => 
    new AppError(
      message || `Tipo de archivo inválido${allowedTypes ? `. Permitidos: ${allowedTypes.join(', ')}` : ''}`, 
      400, 
      'INVALID_FILE_TYPE'
    )
};

/**
 * Función para detectar el tipo de error y crear respuesta apropiada
 */
const getErrorResponse = (error, req) => {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Error interno del servidor';
  let details = null;

  // Error personalizado de la aplicación
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  }
  // Error de validación Joi
  else if (error.name === 'ValidationError' && error.details) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Error de validación';
    details = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
      value: detail.context?.value
    }));
  }
  // Error de MySQL
  else if (error.code && error.code.startsWith('ER_')) {
    statusCode = 500;
    code = 'DATABASE_ERROR';
    
    switch (error.code) {
      case 'ER_DUP_ENTRY':
        statusCode = 409;
        code = 'DUPLICATE_ENTRY';
        message = 'El registro ya existe';
        break;
      case 'ER_NO_REFERENCED_ROW_2':
        statusCode = 400;
        code = 'FOREIGN_KEY_CONSTRAINT';
        message = 'Referencia inválida';
        break;
      case 'ER_ROW_IS_REFERENCED_2':
        statusCode = 409;
        code = 'REFERENCED_RECORD';
        message = 'No se puede eliminar, el registro está siendo referenciado';
        break;
      case 'ER_ACCESS_DENIED_ERROR':
        statusCode = 500;
        code = 'DATABASE_ACCESS_DENIED';
        message = 'Error de conexión a base de datos';
        break;
      case 'ER_TABLE_EXISTS_ERROR':
        statusCode = 500;
        code = 'TABLE_EXISTS';
        message = 'Error de estructura de base de datos';
        break;
      default:
        message = process.env.NODE_ENV === 'development' 
          ? `Error de base de datos: ${error.message}` 
          : 'Error de base de datos';
    }
  }
  // Error JWT
  else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'TOKEN_INVALID';
    message = 'Token inválido';
  }
  else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Token expirado';
  }
  else if (error.name === 'NotBeforeError') {
    statusCode = 401;
    code = 'TOKEN_NOT_ACTIVE';
    message = 'Token no válido aún';
  }
  // Error de casting (MongoDB style, adaptado para MySQL)
  else if (error.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'ID inválido';
  }
  // Error de conexión
  else if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
    statusCode = 503;
    code = 'SERVICE_UNAVAILABLE';
    message = 'Servicio no disponible temporalmente';
  }
  // Error de timeout
  else if (error.code === 'ETIMEDOUT') {
    statusCode = 504;
    code = 'TIMEOUT';
    message = 'Tiempo de espera agotado';
  }
  // Error de Multer (archivos)
  else if (error.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    code = 'FILE_TOO_LARGE';
    message = 'Archivo demasiado grande';
  }
  else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    code = 'UNEXPECTED_FILE';
    message = 'Archivo inesperado';
  }
  // Error genérico
  else {
    // En desarrollo, mostrar el error real
    if (process.env.NODE_ENV === 'development') {
      message = error.message || 'Error interno del servidor';
    }
  }

  return {
    success: false,
    message,
    code,
    ...(details && { details }),
    ...(statusCode >= 500 && process.env.NODE_ENV === 'development' && { 
      stack: error.stack 
    }),
    timestamp: new Date().toISOString()
  };
};

/**
 * Middleware principal de manejo de errores
 */
export const errorHandler = (error, req, res, next) => {
  // Si la respuesta ya fue enviada, delegamos al manejador por defecto de Express
  if (res.headersSent) {
    return next(error);
  }

  // Crear respuesta de error
  const errorResponse = getErrorResponse(error, req);
  const statusCode = error.statusCode || 500;

  // Log del error
  if (statusCode >= 500) {
    // Errores de servidor - log como error
    logger.error(
      req.method,
      req.originalUrl,
      statusCode,
      error,
      req.user?.id,
      req.ip
    );
  } else if (statusCode >= 400) {
    // Errores de cliente - log como warning
    logger.warn('Error de cliente', {
      method: req.method,
      url: req.originalUrl,
      statusCode,
      error: error.message,
      userId: req.user?.id,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
  }

  // Enviar respuesta de error
  res.status(statusCode).json(errorResponse);
};

/**
 * Middleware para capturar errores 404 (rutas no encontradas)
 */
export const notFoundHandler = (req, res, next) => {
  const error = CommonErrors.NOT_FOUND('Endpoint', `Ruta ${req.originalUrl} no encontrada`);
  next(error);
};

/**
 * Wrapper para funciones async para capturar errores automáticamente
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Middleware para validar que el error sea operacional
 */
export const operationalErrorHandler = (error, req, res, next) => {
  // Si es un error operacional, lo manejamos normalmente
  if (error.isOperational) {
    return errorHandler(error, req, res, next);
  }

  // Si no es operacional, es un error de programación
  logger.error('Error de programación detectado', {
    error: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    userId: req.user?.id,
    ip: req.ip
  });

  // En producción, no exponer detalles de errores de programación
  if (process.env.NODE_ENV === 'production') {
    const safeError = CommonErrors.SERVICE_UNAVAILABLE('Servicio temporalmente no disponible');
    return errorHandler(safeError, req, res, next);
  }

  // En desarrollo, mostrar el error completo
  return errorHandler(error, req, res, next);
};

/**
 * Middleware para manejar errores de CORS
 */
export const corsErrorHandler = (req, res, next) => {
  const origin = req.get('Origin');
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];

  if (origin && !allowedOrigins.includes(origin)) {
    const error = CommonErrors.FORBIDDEN('Origen no permitido por CORS');
    return next(error);
  }

  next();
};

/**
 * Middleware para manejar errores de JSON malformado
 */
export const jsonErrorHandler = (error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    const jsonError = CommonErrors.INVALID_INPUT('JSON', 'JSON malformado en el cuerpo de la solicitud');
    return next(jsonError);
  }
  
  next(error);
};

/**
 * Función para crear errores de validación personalizados
 */
export const createValidationError = (field, message, value = null) => {
  const error = CommonErrors.VALIDATION_ERROR(`Error de validación en ${field}`, [{
    field,
    message,
    value
  }]);
  return error;
};

/**
 * Función para crear errores de negocio personalizados
 */
export const createBusinessError = (message, code = 'BUSINESS_ERROR', statusCode = 422) => {
  return new AppError(message, statusCode, code);
};

/**
 * Middleware para loggear todas las respuestas de error
 */
export const errorLogger = (req, res, next) => {
  const originalSend = res.send;
  
  res.send = function(body) {
    if (res.statusCode >= 400) {
      logger.warn('Respuesta de error', {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        body: typeof body === 'string' ? body : JSON.stringify(body),
        userId: req.user?.id,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
    }
    
    return originalSend.call(this, body);
  };
  
  next();
};

/**
 * Función para manejar shutdown graceful en caso de errores críticos
 */
export const handleCriticalError = (error) => {
  logger.error('Error crítico detectado', {
    error: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });

  // Cerrar servidor gracefully
  process.exit(1);
};

// Manejar excepciones no capturadas
process.on('uncaughtException', (error) => {
  logger.error('Excepción no capturada', {
    error: error.message,
    stack: error.stack
  });
  handleCriticalError(error);
});

// Manejar promesas rechazadas no capturadas
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Promesa rechazada no manejada', {
    reason: reason?.message || reason,
    stack: reason?.stack,
    promise: promise.toString()
  });
  handleCriticalError(new Error(reason));
});

export default {
  AppError,
  CommonErrors,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  operationalErrorHandler,
  corsErrorHandler,
  jsonErrorHandler,
  createValidationError,
  createBusinessError,
  errorLogger,
  handleCriticalError
};