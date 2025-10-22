import Joi from 'joi';

/**
 * Validadores para rutas de cupones
 */

// Esquemas base
const idSchema = Joi.string()
  .pattern(/^\d+$/)
  .required()
  .messages({
    'string.pattern.base': 'ID debe ser un número válido',
    'any.required': 'ID es requerido'
  });

const couponCodeSchema = Joi.string()
  .length(8)
  .pattern(/^[A-Z0-9]{8}$/)
  .required()
  .messages({
    'string.length': 'El código del cupón debe tener exactamente 8 caracteres',
    'string.pattern.base': 'El código debe contener solo letras mayúsculas y números',
    'any.required': 'El código del cupón es requerido'
  });

const statusSchema = Joi.string()
  .valid('active', 'used', 'expired', 'cancelled')
  .default('active')
  .messages({
    'any.only': 'Estado de cupón inválido'
  });

const dateSchema = Joi.date()
  .iso()
  .messages({
    'date.format': 'Fecha debe estar en formato ISO 8601'
  });

// Validador para parámetros de ID
export const couponIdValidator = Joi.object({
  id: idSchema
});

// Validador para código de cupón
export const couponCodeValidator = Joi.object({
  code: couponCodeSchema
});

// Validador para obtener cupones
export const getCouponsValidator = Joi.object({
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
  userId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de usuario debe ser un número válido'
    }),
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido'
    }),
  promotionId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de promoción debe ser un número válido'
    }),
  status: statusSchema.optional(),
  search: Joi.string()
    .min(2)
    .max(50)
    .optional()
    .messages({
      'string.min': 'La búsqueda debe tener al menos 2 caracteres',
      'string.max': 'La búsqueda no puede tener más de 50 caracteres'
    }),
  startDate: dateSchema.optional(),
  endDate: dateSchema
    .when('startDate', {
      is: Joi.exist(),
      then: Joi.date().greater(Joi.ref('startDate')),
      otherwise: Joi.optional()
    })
    .messages({
      'date.greater': 'La fecha de fin debe ser posterior a la fecha de inicio'
    }),
  sortBy: Joi.string()
    .valid('createdAt', 'code', 'status', 'expiresAt', 'usedAt')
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

// Validador para crear cupón
export const createCouponValidator = Joi.object({
  userId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de usuario debe ser un número válido',
      'any.required': 'ID de usuario es requerido'
    }),
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
  promotionId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de promoción debe ser un número válido',
      'any.required': 'ID de promoción es requerido'
    }),
  // El código se genera automáticamente, pero se puede especificar
  code: Joi.string()
    .length(8)
    .pattern(/^[A-Z0-9]{8}$/)
    .optional()
    .messages({
      'string.length': 'El código del cupón debe tener exactamente 8 caracteres',
      'string.pattern.base': 'El código debe contener solo letras mayúsculas y números'
    }),
  expiresAt: dateSchema
    .min('now')
    .required()
    .messages({
      'date.min': 'La fecha de expiración no puede ser en el pasado',
      'any.required': 'La fecha de expiración es requerida'
    }),
  metadata: Joi.object({
    source: Joi.string()
      .valid('promotion_claim', 'admin_issued', 'loyalty_reward', 'referral_bonus', 'campaign')
      .default('promotion_claim'),
    campaignId: Joi.string()
      .pattern(/^\d+$/)
      .optional(),
    notes: Joi.string()
      .max(500)
      .optional()
      .messages({
        'string.max': 'Las notas no pueden tener más de 500 caracteres'
      })
  }).optional().default({})
});

// Validador para generar cupones en lote
export const bulkCreateCouponsValidator = Joi.object({
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
  promotionId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de promoción debe ser un número válido',
      'any.required': 'ID de promoción es requerido'
    }),
  userIds: Joi.array()
    .items(
      Joi.string()
        .pattern(/^\d+$/)
        .messages({
          'string.pattern.base': 'Cada ID de usuario debe ser un número válido'
        })
    )
    .min(1)
    .max(1000)
    .required()
    .messages({
      'array.min': 'Se debe proporcionar al menos un ID de usuario',
      'array.max': 'No se pueden crear más de 1000 cupones a la vez',
      'any.required': 'Los IDs de usuario son requeridos'
    }),
  expiresAt: dateSchema
    .min('now')
    .required()
    .messages({
      'date.min': 'La fecha de expiración no puede ser en el pasado',
      'any.required': 'La fecha de expiración es requerida'
    }),
  metadata: Joi.object({
    source: Joi.string()
      .valid('promotion_claim', 'admin_issued', 'loyalty_reward', 'referral_bonus', 'campaign')
      .default('admin_issued'),
    campaignId: Joi.string()
      .pattern(/^\d+$/)
      .optional(),
    notes: Joi.string()
      .max(500)
      .optional()
      .messages({
        'string.max': 'Las notas no pueden tener más de 500 caracteres'
      })
  }).optional().default({})
});

// Validador para actualizar cupón
export const updateCouponValidator = Joi.object({
  status: statusSchema.optional(),
  expiresAt: dateSchema
    .min('now')
    .optional()
    .messages({
      'date.min': 'La fecha de expiración no puede ser en el pasado'
    }),
  metadata: Joi.object({
    source: Joi.string()
      .valid('promotion_claim', 'admin_issued', 'loyalty_reward', 'referral_bonus', 'campaign')
      .optional(),
    campaignId: Joi.string()
      .pattern(/^\d+$/)
      .optional(),
    notes: Joi.string()
      .max(500)
      .optional()
      .messages({
        'string.max': 'Las notas no pueden tener más de 500 caracteres'
      })
  }).optional()
});

// Validador para validar cupón (antes de usar)
export const validateCouponValidator = Joi.object({
  code: couponCodeSchema,
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
  userId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de usuario debe ser un número válido'
    }),
  orderAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .optional()
    .messages({
      'number.min': 'El monto de la orden debe ser positivo',
      'number.max': 'El monto de la orden es demasiado alto'
    })
});

// Validador para usar cupón
export const useCouponValidator = Joi.object({
  code: couponCodeSchema,
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido',
      'any.required': 'ID de negocio es requerido'
    }),
  userId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID de usuario debe ser un número válido',
      'any.required': 'ID de usuario es requerido'
    }),
  orderAmount: Joi.number()
    .min(0)
    .max(999999.99)
    .precision(2)
    .required()
    .messages({
      'number.min': 'El monto de la orden debe ser positivo',
      'number.max': 'El monto de la orden es demasiado alto',
      'any.required': 'El monto de la orden es requerido'
    }),
  orderDetails: Joi.object({
    orderId: Joi.string()
      .min(1)
      .max(100)
      .optional(),
    items: Joi.array()
      .items(
        Joi.object({
          name: Joi.string().required(),
          quantity: Joi.number().integer().min(1).required(),
          price: Joi.number().min(0).precision(2).required()
        })
      )
      .optional(),
    paymentMethod: Joi.string()
      .valid('cash', 'card', 'digital_wallet', 'bank_transfer', 'other')
      .optional()
  }).optional().default({})
});

// Validador para mis cupones (usuario)
export const myCouponsValidator = Joi.object({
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
  status: statusSchema.optional(),
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido'
    }),
  expired: Joi.boolean()
    .optional()
});

// Validador para cupones por negocio
export const couponsByBusinessValidator = Joi.object({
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
    .max(100)
    .default(20)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 100'
    }),
  status: statusSchema.optional(),
  userId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de usuario debe ser un número válido'
    })
});

// Validador para estadísticas de cupones
export const couponStatsValidator = Joi.object({
  period: Joi.string()
    .valid('7d', '30d', '90d', '1y', 'all')
    .default('30d')
    .messages({
      'any.only': 'Período inválido. Opciones: 7d, 30d, 90d, 1y, all'
    }),
  businessId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de negocio debe ser un número válido'
    }),
  promotionId: Joi.string()
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.pattern.base': 'ID de promoción debe ser un número válido'
    })
});

// Validador para cancelar cupón
export const cancelCouponValidator = Joi.object({
  reason: Joi.string()
    .min(10)
    .max(500)
    .required()
    .messages({
      'string.min': 'La razón debe tener al menos 10 caracteres',
      'string.max': 'La razón no puede tener más de 500 caracteres',
      'any.required': 'La razón de cancelación es requerida'
    })
});

// Validador para extender expiración
export const extendCouponValidator = Joi.object({
  newExpirationDate: dateSchema
    .min('now')
    .required()
    .messages({
      'date.min': 'La nueva fecha de expiración no puede ser en el pasado',
      'any.required': 'La nueva fecha de expiración es requerida'
    })
});

// Validador para reenviar cupón
export const resendCouponValidator = Joi.object({
  method: Joi.string()
    .valid('email', 'sms', 'push')
    .default('email')
    .messages({
      'any.only': 'Método de envío inválido. Opciones: email, sms, push'
    })
});

// Validador para transferir cupón
export const transferCouponValidator = Joi.object({
  newUserId: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.pattern.base': 'ID del nuevo usuario debe ser un número válido',
      'any.required': 'ID del nuevo usuario es requerido'
    }),
  reason: Joi.string()
    .min(10)
    .max(500)
    .optional()
    .messages({
      'string.min': 'La razón debe tener al menos 10 caracteres',
      'string.max': 'La razón no puede tener más de 500 caracteres'
    })
});

export default {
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
};