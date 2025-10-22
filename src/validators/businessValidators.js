import Joi from 'joi';

/**
 * Validadores para rutas de negocios
 */

// Esquemas base
const idSchema = Joi.string()
  .pattern(/^\d+$/)
  .required()
  .messages({
    'string.pattern.base': 'ID debe ser un número válido',
    'any.required': 'ID es requerido'
  });

const coordinateSchema = Joi.number()
  .precision(8)
  .messages({
    'number.base': 'Debe ser un número válido'
  });

const businessNameSchema = Joi.string()
  .min(2)
  .max(100)
  .required()
  .messages({
    'string.min': 'El nombre debe tener al menos 2 caracteres',
    'string.max': 'El nombre no puede tener más de 100 caracteres',
    'any.required': 'El nombre del negocio es requerido'
  });

const categorySchema = Joi.string()
  .valid(
    'restaurants',
    'retail',
    'services',
    'health',
    'beauty',
    'fitness',
    'entertainment',
    'education',
    'automotive',
    'real_estate',
    'technology',
    'travel',
    'finance',
    'other'
  )
  .required()
  .messages({
    'any.only': 'Categoría inválida',
    'any.required': 'La categoría es requerida'
  });

const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .optional()
  .messages({
    'string.email': 'Debe ser un email válido'
  });

const phoneSchema = Joi.string()
  .pattern(/^\+?[1-9]\d{1,14}$/)
  .optional()
  .messages({
    'string.pattern.base': 'Formato de teléfono inválido'
  });

const urlSchema = Joi.string()
  .uri({ scheme: ['http', 'https'] })
  .optional()
  .messages({
    'string.uri': 'Debe ser una URL válida'
  });

// Validador para parámetros de ID
export const businessIdValidator = Joi.object({
  id: idSchema
});

// Validador para obtener negocios
export const getBusinessesValidator = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'La página debe ser mayor a 0'
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 100'
    }),
  category: categorySchema.optional(),
  isActive: Joi.boolean()
    .optional(),
  isVerified: Joi.boolean()
    .optional(),
  search: Joi.string()
    .min(2)
    .max(100)
    .optional()
    .messages({
      'string.min': 'La búsqueda debe tener al menos 2 caracteres',
      'string.max': 'La búsqueda no puede tener más de 100 caracteres'
    }),
  lat: coordinateSchema
    .min(-90)
    .max(90)
    .optional()
    .messages({
      'number.min': 'Latitud debe estar entre -90 y 90',
      'number.max': 'Latitud debe estar entre -90 y 90'
    }),
  lon: coordinateSchema
    .min(-180)
    .max(180)
    .optional()
    .messages({
      'number.min': 'Longitud debe estar entre -180 y 180',
      'number.max': 'Longitud debe estar entre -180 y 180'
    }),
  radius: Joi.number()
    .min(0.1)
    .max(100)
    .default(10)
    .messages({
      'number.min': 'El radio mínimo es 0.1 km',
      'number.max': 'El radio máximo es 100 km'
    }),
  sortBy: Joi.string()
    .valid('createdAt', 'name', 'category', 'distance')
    .default('createdAt')
    .messages({
      'any.only': 'Campo de ordenamiento inválido'
    }),
  sortOrder: Joi.string()
    .valid('asc', 'desc')
    .default('desc')
    .messages({
      'any.only': 'Orden de clasificación inválido'
    })
});

// Validador para crear negocio
export const createBusinessValidator = Joi.object({
  name: businessNameSchema,
  description: Joi.string()
    .min(10)
    .max(1000)
    .required()
    .messages({
      'string.min': 'La descripción debe tener al menos 10 caracteres',
      'string.max': 'La descripción no puede tener más de 1000 caracteres',
      'any.required': 'La descripción es requerida'
    }),
  category: categorySchema,
  address: Joi.string()
    .min(10)
    .max(200)
    .required()
    .messages({
      'string.min': 'La dirección debe tener al menos 10 caracteres',
      'string.max': 'La dirección no puede tener más de 200 caracteres',
      'any.required': 'La dirección es requerida'
    }),
  latitude: coordinateSchema
    .min(-90)
    .max(90)
    .optional()
    .messages({
      'number.min': 'Latitud debe estar entre -90 y 90',
      'number.max': 'Latitud debe estar entre -90 y 90'
    }),
  longitude: coordinateSchema
    .min(-180)
    .max(180)
    .optional()
    .messages({
      'number.min': 'Longitud debe estar entre -180 y 180',
      'number.max': 'Longitud debe estar entre -180 y 180'
    }),
  phone: phoneSchema,
  email: emailSchema,
  website: urlSchema,
  openingHours: Joi.object({
    monday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    tuesday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    wednesday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    thursday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    friday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    saturday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    sunday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional()
  }).optional(),
  socialMedia: Joi.object({
    facebook: urlSchema,
    instagram: urlSchema,
    twitter: urlSchema,
    whatsapp: phoneSchema,
    tiktok: urlSchema
  }).optional()
});

// Validador para actualizar negocio
export const updateBusinessValidator = Joi.object({
  name: businessNameSchema.optional(),
  description: Joi.string()
    .min(10)
    .max(1000)
    .optional()
    .messages({
      'string.min': 'La descripción debe tener al menos 10 caracteres',
      'string.max': 'La descripción no puede tener más de 1000 caracteres'
    }),
  category: categorySchema.optional(),
  address: Joi.string()
    .min(10)
    .max(200)
    .optional()
    .messages({
      'string.min': 'La dirección debe tener al menos 10 caracteres',
      'string.max': 'La dirección no puede tener más de 200 caracteres'
    }),
  latitude: coordinateSchema
    .min(-90)
    .max(90)
    .optional()
    .messages({
      'number.min': 'Latitud debe estar entre -90 y 90',
      'number.max': 'Latitud debe estar entre -90 y 90'
    }),
  longitude: coordinateSchema
    .min(-180)
    .max(180)
    .optional()
    .messages({
      'number.min': 'Longitud debe estar entre -180 y 180',
      'number.max': 'Longitud debe estar entre -180 y 180'
    }),
  phone: phoneSchema,
  email: emailSchema,
  website: urlSchema,
  openingHours: Joi.object({
    monday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    tuesday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    wednesday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    thursday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    friday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    saturday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional(),
    sunday: Joi.object({
      open: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      close: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
      closed: Joi.boolean().default(false)
    }).optional()
  }).optional(),
  socialMedia: Joi.object({
    facebook: urlSchema,
    instagram: urlSchema,
    twitter: urlSchema,
    whatsapp: phoneSchema,
    tiktok: urlSchema
  }).optional(),
  // Campos que solo admin puede actualizar
  isActive: Joi.boolean().optional(),
  isVerified: Joi.boolean().optional()
});

// Validador para negocios cercanos
export const nearbyBusinessesValidator = Joi.object({
  lat: coordinateSchema
    .min(-90)
    .max(90)
    .required()
    .messages({
      'number.min': 'Latitud debe estar entre -90 y 90',
      'number.max': 'Latitud debe estar entre -90 y 90',
      'any.required': 'Latitud requerida'
    }),
  lon: coordinateSchema
    .min(-180)
    .max(180)
    .required()
    .messages({
      'number.min': 'Longitud debe estar entre -180 y 180',
      'number.max': 'Longitud debe estar entre -180 y 180',
      'any.required': 'Longitud requerida'
    }),
  radius: Joi.number()
    .min(0.1)
    .max(100)
    .default(10)
    .messages({
      'number.min': 'El radio mínimo es 0.1 km',
      'number.max': 'El radio máximo es 100 km'
    }),
  category: categorySchema.optional(),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(50)
    .default(20)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 50'
    })
});

// Validador para estadísticas de negocio
export const businessStatsValidator = Joi.object({
  period: Joi.string()
    .valid('7d', '30d', '90d', '1y')
    .default('30d')
    .messages({
      'any.only': 'Período inválido. Opciones: 7d, 30d, 90d, 1y'
    })
});

// Validador para actualizar estado de negocio
export const updateBusinessStatusValidator = Joi.object({
  isActive: Joi.boolean()
    .required()
    .messages({
      'any.required': 'Estado activo/inactivo requerido'
    })
});

// Validador para subida de imágenes
export const uploadImageValidator = Joi.object({
  // Multer manejará la validación del archivo
}).unknown(true);

// Validador para mis negocios
export const myBusinessesValidator = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'La página debe ser mayor a 0'
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(50)
    .default(20)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 50'
    })
});

export default {
  businessIdValidator,
  getBusinessesValidator,
  createBusinessValidator,
  updateBusinessValidator,
  nearbyBusinessesValidator,
  businessStatsValidator,
  updateBusinessStatusValidator,
  uploadImageValidator,
  myBusinessesValidator
};