import Joi from 'joi';

/**
 * Validadores para rutas de promociones
 */

// Esquemas base
const idSchema = Joi.string()
  .pattern(/^\d+$/)
  .required()
  .messages({
    'string.pattern.base': 'ID debe ser un número válido',
    'any.required': 'ID es requerido'
  });

const titleSchema = Joi.string()
  .min(5)
  .max(100)
  .required()
  .messages({
    'string.min': 'El título debe tener al menos 5 caracteres',
    'string.max': 'El título no puede tener más de 100 caracteres',
    'any.required': 'El título es requerido'
  });

const descriptionSchema = Joi.string()
  .min(20)
  .max(2000)
  .required()
  .messages({
    'string.min': 'La descripción debe tener al menos 20 caracteres',
    'string.max': 'La descripción no puede tener más de 2000 caracteres',
    'any.required': 'La descripción es requerida'
  });

const discountTypeSchema = Joi.string()
  .valid('percentage', 'fixed_amount', 'buy_x_get_y', 'free_item')
  .required()
  .messages({
    'any.only': 'Tipo de descuento inválido',
    'any.required': 'El tipo de descuento es requerido'
  });

const discountValueSchema = Joi.number()
  .min(0)
  .max(999999.99)
  .precision(2)
  .positive()
  .required()
  .messages({
    'number.min': 'El valor de descuento debe ser positivo',
    'number.max': 'El valor de descuento es demasiado alto',
    'number.positive': 'El valor de descuento debe ser positivo',
    'any.required': 'El valor de descuento es requerido'
  });

const promotionTypeSchema = Joi.string()
  .valid('limited_time', 'flash_sale', 'loyalty', 'seasonal', 'clearance', 'welcome', 'bulk')
  .required()
  .messages({
    'any.only': 'Tipo de promoción inválido',
    'any.required': 'El tipo de promoción es requerido'
  });

const targetAudienceSchema = Joi.string()
  .valid('all', 'new_customers', 'returning_customers', 'vip_customers', 'students', 'seniors')
  .default('all')
  .messages({
    'any.only': 'Audiencia objetivo inválida'
  });

const dateSchema = Joi.date()
  .iso()
  .messages({
    'date.format': 'Fecha debe estar en formato ISO 8601'
  });

// Validador para parámetros de ID
export const promotionIdValidator = Joi.object({
  id: idSchema
});

// Validador para obtener promociones
export const getPromotionsValidator = Joi.object({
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
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido'
    }),
  promotionType: promotionTypeSchema.optional(),
  discountType: discountTypeSchema.optional(),
  targetAudience: targetAudienceSchema.optional(),
  isActive: Joi.boolean()
    .optional(),
  search: Joi.string()
    .min(2)
    .max(100)
    .optional()
    .messages({
      'string.min': 'La búsqueda debe tener al menos 2 caracteres',
      'string.max': 'La búsqueda no puede tener más de 100 caracteres'
    }),
  category: Joi.string()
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
    .optional()
    .messages({
      'any.only': 'Categoría inválida'
    }),
  lat: Joi.number()
    .precision(8)
    .min(-90)
    .max(90)
    .optional()
    .messages({
      'number.min': 'Latitud debe estar entre -90 y 90',
      'number.max': 'Latitud debe estar entre -90 y 90'
    }),
  lon: Joi.number()
    .precision(8)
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
    .valid('createdAt', 'title', 'discountValue', 'expiresAt', 'usageCount', 'distance')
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

// Validador para crear promoción
export const createPromotionValidator = Joi.object({
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
  title: titleSchema,
  description: descriptionSchema,
  discountType: discountTypeSchema,
  discountValue: discountValueSchema,
  promotionType: promotionTypeSchema,
  targetAudience: targetAudienceSchema,
  minPurchaseAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .default(0)
    .messages({
      'number.min': 'El monto mínimo debe ser positivo',
      'number.max': 'El monto mínimo es demasiado alto'
    }),
  maxDiscountAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .optional()
    .messages({
      'number.min': 'El descuento máximo debe ser positivo',
      'number.max': 'El descuento máximo es demasiado alto'
    }),
  maxUsages: Joi.number()
    .integer()
    .min(1)
    .max(1000000)
    .default(100)
    .messages({
      'number.min': 'Los usos máximos deben ser al menos 1',
      'number.max': 'Los usos máximos son demasiado altos',
      'number.integer': 'Los usos máximos deben ser un número entero'
    }),
  maxUsagesPerUser: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(1)
    .messages({
      'number.min': 'Los usos por usuario deben ser al menos 1',
      'number.max': 'Los usos por usuario no pueden ser más de 100',
      'number.integer': 'Los usos por usuario deben ser un número entero'
    }),
  startsAt: dateSchema
    .min('now')
    .default(new Date())
    .messages({
      'date.min': 'La fecha de inicio no puede ser en el pasado'
    }),
  expiresAt: dateSchema
    .greater(Joi.ref('startsAt'))
    .required()
    .messages({
      'date.greater': 'La fecha de expiración debe ser posterior a la fecha de inicio',
      'any.required': 'La fecha de expiración es requerida'
    }),
  termsAndConditions: Joi.string()
    .min(20)
    .max(2000)
    .optional()
    .messages({
      'string.min': 'Los términos deben tener al menos 20 caracteres',
      'string.max': 'Los términos no pueden tener más de 2000 caracteres'
    }),
  tags: Joi.array()
    .items(
      Joi.string()
        .min(2)
        .max(30)
        .pattern(/^[a-zA-Z0-9_-]+$/)
        .messages({
          'string.min': 'Cada etiqueta debe tener al menos 2 caracteres',
          'string.max': 'Cada etiqueta no puede tener más de 30 caracteres',
          'string.pattern.base': 'Las etiquetas solo pueden contener letras, números, guiones y guiones bajos'
        })
    )
    .max(10)
    .default([])
    .messages({
      'array.max': 'No se pueden agregar más de 10 etiquetas'
    }),
  buyXGetY: Joi.object({
    buyQuantity: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .when('$discountType', {
        is: 'buy_x_get_y',
        then: Joi.required(),
        otherwise: Joi.optional()
      }),
    getQuantity: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .when('$discountType', {
        is: 'buy_x_get_y',
        then: Joi.required(),
        otherwise: Joi.optional()
      })
  }).optional()
}).with('maxDiscountAmount', 'discountType');

// Validador para actualizar promoción
export const updatePromotionValidator = Joi.object({
  title: titleSchema.optional(),
  description: descriptionSchema.optional(),
  discountType: discountTypeSchema.optional(),
  discountValue: discountValueSchema.optional(),
  promotionType: promotionTypeSchema.optional(),
  targetAudience: targetAudienceSchema.optional(),
  minPurchaseAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .optional()
    .messages({
      'number.min': 'El monto mínimo debe ser positivo',
      'number.max': 'El monto mínimo es demasiado alto'
    }),
  maxDiscountAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .optional()
    .messages({
      'number.min': 'El descuento máximo debe ser positivo',
      'number.max': 'El descuento máximo es demasiado alto'
    }),
  maxUsages: Joi.number()
    .integer()
    .min(1)
    .max(1000000)
    .optional()
    .messages({
      'number.min': 'Los usos máximos deben ser al menos 1',
      'number.max': 'Los usos máximos son demasiado altos',
      'number.integer': 'Los usos máximos deben ser un número entero'
    }),
  maxUsagesPerUser: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .optional()
    .messages({
      'number.min': 'Los usos por usuario deben ser al menos 1',
      'number.max': 'Los usos por usuario no pueden ser más de 100',
      'number.integer': 'Los usos por usuario deben ser un número entero'
    }),
  startsAt: dateSchema
    .optional()
    .messages({
      'date.format': 'Fecha de inicio debe estar en formato ISO 8601'
    }),
  expiresAt: dateSchema
    .greater(Joi.ref('startsAt'))
    .optional()
    .messages({
      'date.greater': 'La fecha de expiración debe ser posterior a la fecha de inicio'
    }),
  termsAndConditions: Joi.string()
    .min(20)
    .max(2000)
    .optional()
    .messages({
      'string.min': 'Los términos deben tener al menos 20 caracteres',
      'string.max': 'Los términos no pueden tener más de 2000 caracteres'
    }),
  tags: Joi.array()
    .items(
      Joi.string()
        .min(2)
        .max(30)
        .pattern(/^[a-zA-Z0-9_-]+$/)
        .messages({
          'string.min': 'Cada etiqueta debe tener al menos 2 caracteres',
          'string.max': 'Cada etiqueta no puede tener más de 30 caracteres',
          'string.pattern.base': 'Las etiquetas solo pueden contener letras, números, guiones y guiones bajos'
        })
    )
    .max(10)
    .optional()
    .messages({
      'array.max': 'No se pueden agregar más de 10 etiquetas'
    }),
  buyXGetY: Joi.object({
    buyQuantity: Joi.number()
      .integer()
      .min(1)
      .max(100),
    getQuantity: Joi.number()
      .integer()
      .min(1)
      .max(100)
  }).optional(),
  // Solo admin puede actualizar estos campos
  isActive: Joi.boolean().optional(),
  isFeatured: Joi.boolean().optional()
});

// Validador para promociones por negocio
export const promotionsByBusinessValidator = Joi.object({
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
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
    }),
  isActive: Joi.boolean()
    .optional()
});

// Validador para estadísticas de promoción
export const promotionStatsValidator = Joi.object({
  period: Joi.string()
    .valid('7d', '30d', '90d', '1y', 'all')
    .default('30d')
    .messages({
      'any.only': 'Período inválido. Opciones: 7d, 30d, 90d, 1y, all'
    })
});

// Validador para activar/desactivar promoción
export const updatePromotionStatusValidator = Joi.object({
  isActive: Joi.boolean()
    .required()
    .messages({
      'any.required': 'Estado activo/inactivo requerido'
    })
});

// Validador para promoción destacada
export const updatePromotionFeaturedValidator = Joi.object({
  isFeatured: Joi.boolean()
    .required()
    .messages({
      'any.required': 'Estado destacado requerido'
    })
});

// Validador para mis promociones
export const myPromotionsValidator = Joi.object({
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
    }),
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido'
    }),
  status: Joi.string()
    .valid('active', 'inactive', 'expired', 'all')
    .default('all')
    .messages({
      'any.only': 'Estado inválido. Opciones: active, inactive, expired, all'
    })
});

// Validador para promociones destacadas
export const featuredPromotionsValidator = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(20)
    .default(10)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 20'
    }),
  category: Joi.string()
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
    .optional()
    .messages({
      'any.only': 'Categoría inválida'
    })
});

// Validador para clonar promoción
export const clonePromotionValidator = Joi.object({
  title: titleSchema.optional(),
  startsAt: dateSchema
    .min('now')
    .optional()
    .messages({
      'date.min': 'La fecha de inicio no puede ser en el pasado'
    }),
  expiresAt: dateSchema
    .optional()
    .messages({
      'date.format': 'Fecha de expiración debe estar en formato ISO 8601'
    })
});

export default {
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
};