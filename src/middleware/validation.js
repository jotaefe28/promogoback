import Joi from 'joi';
import logger from '../utils/logger.js';

/**
 * Middleware de validación usando Joi
 */

/**
 * Crear middleware de validación para diferentes partes de la request
 */
export const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false, // Retornar todos los errores, no solo el primero
      stripUnknown: true, // Remover campos no definidos en el schema
      convert: true // Convertir tipos automáticamente
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));

      logger.warn('Error de validación', {
        endpoint: req.path,
        method: req.method,
        property,
        errors,
        ip: req.ip,
        userId: req.user?.id
      });

      return res.status(400).json({
        success: false,
        message: 'Error de validación',
        errors,
        code: 'VALIDATION_ERROR'
      });
    }

    // Reemplazar los datos originales con los datos validados y sanitizados
    req[property] = value;
    next();
  };
};

/**
 * Validar múltiples propiedades de la request
 */
export const validateMultiple = (schemas) => {
  return (req, res, next) => {
    const errors = [];

    for (const [property, schema] of Object.entries(schemas)) {
      const { error, value } = schema.validate(req[property], {
        abortEarly: false,
        stripUnknown: true,
        convert: true
      });

      if (error) {
        const propertyErrors = error.details.map(detail => ({
          property,
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));
        errors.push(...propertyErrors);
      } else {
        req[property] = value;
      }
    }

    if (errors.length > 0) {
      logger.warn('Error de validación múltiple', {
        endpoint: req.path,
        method: req.method,
        errors,
        ip: req.ip,
        userId: req.user?.id
      });

      return res.status(400).json({
        success: false,
        message: 'Error de validación',
        errors,
        code: 'VALIDATION_ERROR'
      });
    }

    next();
  };
};

/**
 * Esquemas de validación comunes reutilizables
 */
export const commonSchemas = {
  // ID numérico positivo
  id: Joi.number().integer().positive().required(),
  
  // ID opcional
  optionalId: Joi.number().integer().positive().optional(),
  
  // Email válido
  email: Joi.string()
    .email({ minDomainSegments: 2, tlds: { allow: true } })
    .lowercase()
    .max(255)
    .required(),
  
  // Email opcional
  optionalEmail: Joi.string()
    .email({ minDomainSegments: 2, tlds: { allow: true } })
    .lowercase()
    .max(255)
    .optional(),
  
  // Contraseña segura
  password: Joi.string()
    .min(6)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .required()
    .messages({
      'string.pattern.base': 'La contraseña debe contener al menos una letra minúscula, una mayúscula y un número'
    }),
  
  // Contraseña opcional
  optionalPassword: Joi.string()
    .min(6)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .optional()
    .messages({
      'string.pattern.base': 'La contraseña debe contener al menos una letra minúscula, una mayúscula y un número'
    }),
  
  // Nombre completo
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .pattern(/^[a-zA-ZÀ-ÿ\u00f1\u00d1\s]+$/)
    .required()
    .messages({
      'string.pattern.base': 'El nombre solo puede contener letras y espacios'
    }),
  
  // Nombre opcional
  optionalName: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .pattern(/^[a-zA-ZÀ-ÿ\u00f1\u00d1\s]+$/)
    .optional()
    .messages({
      'string.pattern.base': 'El nombre solo puede contener letras y espacios'
    }),
  
  // Teléfono
  phone: Joi.string()
    .pattern(/^[\+]?[1-9][\d]{0,15}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Formato de teléfono inválido'
    }),
  
  // URL válida
  url: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .optional(),
  
  // Fecha ISO
  date: Joi.date().iso().required(),
  
  // Fecha opcional
  optionalDate: Joi.date().iso().optional(),
  
  // Coordenadas geográficas
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  
  // Coordenadas opcionales
  optionalLatitude: Joi.number().min(-90).max(90).optional(),
  optionalLongitude: Joi.number().min(-180).max(180).optional(),
  
  // Paginación
  page: Joi.number().integer().min(1).default(1).optional(),
  limit: Joi.number().integer().min(1).max(100).default(20).optional(),
  
  // Radio de búsqueda
  radius: Joi.number().integer().min(100).max(50000).default(10000).optional(),
  
  // Estado booleano
  isActive: Joi.boolean().default(true).optional(),
  
  // Roles válidos
  role: Joi.string().valid('user', 'business', 'admin').default('user').optional(),
  
  // Estado de promoción
  promotionStatus: Joi.string()
    .valid('draft', 'active', 'paused', 'expired', 'rejected')
    .optional(),
  
  // Tipo de descuento
  discountType: Joi.string()
    .valid('percentage', 'fixed', 'bogo', 'freebie')
    .required(),
  
  // Valor de descuento
  discountValue: Joi.number().positive().required(),
  
  // Estado de cupón
  couponStatus: Joi.string()
    .valid('active', 'used', 'expired', 'cancelled')
    .optional(),
  
  // Texto de búsqueda
  searchTerm: Joi.string().trim().min(2).max(100).required(),
  
  // Descripción
  description: Joi.string().trim().max(1000).optional(),
  
  // Dirección
  address: Joi.string().trim().max(500).optional(),
  
  // Ciudad
  city: Joi.string().trim().max(100).optional(),
  
  // Estado/Provincia
  state: Joi.string().trim().max(100).optional(),
  
  // Código postal
  zipCode: Joi.string().trim().max(20).optional(),
  
  // Categoría
  category: Joi.string().trim().max(50).optional(),
  
  // Título
  title: Joi.string().trim().min(5).max(200).required(),
  
  // Título opcional
  optionalTitle: Joi.string().trim().min(5).max(200).optional(),
  
  // Precio
  price: Joi.number().positive().precision(2).optional(),
  
  // Cantidad
  quantity: Joi.number().integer().positive().optional(),
  
  // Array de IDs
  idArray: Joi.array().items(Joi.number().integer().positive()).optional(),
  
  // Array de strings
  stringArray: Joi.array().items(Joi.string().trim()).optional(),
  
  // Objeto de ubicación
  location: Joi.object({
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    address: Joi.string().trim().max(500).optional(),
    city: Joi.string().trim().max(100).optional(),
    state: Joi.string().trim().max(100).optional(),
    zipCode: Joi.string().trim().max(20).optional()
  }).optional(),
  
  // Objeto de contacto
  contact: Joi.object({
    phone: Joi.string().pattern(/^[\+]?[1-9][\d]{0,15}$/).optional(),
    email: Joi.string().email().optional(),
    website: Joi.string().uri({ scheme: ['http', 'https'] }).optional(),
    socialMedia: Joi.object({
      facebook: Joi.string().uri().optional(),
      instagram: Joi.string().uri().optional(),
      twitter: Joi.string().uri().optional()
    }).optional()
  }).optional(),
  
  // Horarios de negocio
  hours: Joi.object({
    monday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    tuesday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    wednesday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    thursday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    friday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    saturday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional(),
    sunday: Joi.object({
      open: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      close: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
      closed: Joi.boolean().default(false)
    }).optional()
  }).optional()
};

/**
 * Sanitización adicional para campos específicos
 */
export const sanitize = {
  /**
   * Sanitizar texto para prevenir XSS
   */
  text: (text) => {
    if (!text || typeof text !== 'string') return text;
    
    return text
      .replace(/[<>]/g, '') // Remover < y >
      .replace(/javascript:/gi, '') // Remover javascript:
      .replace(/on\w+\s*=/gi, '') // Remover event handlers
      .trim();
  },

  /**
   * Sanitizar email
   */
  email: (email) => {
    if (!email || typeof email !== 'string') return email;
    return email.toLowerCase().trim();
  },

  /**
   * Sanitizar teléfono
   */
  phone: (phone) => {
    if (!phone || typeof phone !== 'string') return phone;
    return phone.replace(/[^\d\+]/g, '');
  },

  /**
   * Sanitizar URL
   */
  url: (url) => {
    if (!url || typeof url !== 'string') return url;
    
    // Asegurar que empiece con http:// o https://
    if (!url.match(/^https?:\/\//)) {
      url = 'https://' + url;
    }
    
    return url.trim();
  }
};

/**
 * Middleware para sanitización adicional después de validación
 */
export const sanitizeData = (req, res, next) => {
  const sanitizeObject = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string') {
        if (key.includes('email')) {
          obj[key] = sanitize.email(value);
        } else if (key.includes('phone')) {
          obj[key] = sanitize.phone(value);
        } else if (key.includes('url') || key.includes('website')) {
          obj[key] = sanitize.url(value);
        } else {
          obj[key] = sanitize.text(value);
        }
      } else if (typeof value === 'object' && value !== null) {
        sanitizeObject(value);
      }
    }
  };

  // Sanitizar body, query y params
  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  if (req.params) sanitizeObject(req.params);

  next();
};

/**
 * Validación personalizada para archivos subidos
 */
export const validateFile = (options = {}) => {
  const {
    required = false,
    maxSize = 5 * 1024 * 1024, // 5MB por defecto
    allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions = ['jpg', 'jpeg', 'png', 'webp']
  } = options;

  return (req, res, next) => {
    const file = req.file;

    if (!file) {
      if (required) {
        return res.status(400).json({
          success: false,
          message: 'Archivo requerido',
          code: 'FILE_REQUIRED'
        });
      }
      return next();
    }

    // Validar tamaño
    if (file.size > maxSize) {
      return res.status(400).json({
        success: false,
        message: `El archivo es demasiado grande. Máximo ${Math.round(maxSize / 1024 / 1024)}MB`,
        code: 'FILE_TOO_LARGE'
      });
    }

    // Validar tipo MIME
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: `Tipo de archivo no permitido. Tipos válidos: ${allowedTypes.join(', ')}`,
        code: 'INVALID_FILE_TYPE'
      });
    }

    // Validar extensión
    const extension = file.originalname.split('.').pop()?.toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      return res.status(400).json({
        success: false,
        message: `Extensión no permitida. Extensiones válidas: ${allowedExtensions.join(', ')}`,
        code: 'INVALID_FILE_EXTENSION'
      });
    }

    next();
  };
};

// Alias para compatibilidad
export const validateRequest = validate;

export default {
  validate,
  validateRequest,
  validateMultiple,
  commonSchemas,
  sanitize,
  sanitizeData,
  validateFile
};