import Joi from 'joi';

/**
 * Validadores para rutas de usuarios
 */

// Esquemas base
const idSchema = Joi.string()
  .pattern(/^\d+$/)
  .required()
  .messages({
    'string.pattern.base': 'ID debe ser un número válido',
    'any.required': 'ID es requerido'
  });

const nameSchema = Joi.string()
  .min(2)
  .max(50)
  .pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
  .messages({
    'string.min': 'Debe tener al menos 2 caracteres',
    'string.max': 'No puede tener más de 50 caracteres',
    'string.pattern.base': 'Solo se permiten letras y espacios'
  });

const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .messages({
    'string.email': 'Debe ser un email válido'
  });

const phoneSchema = Joi.string()
  .pattern(/^\+?[1-9]\d{1,14}$/)
  .optional()
  .messages({
    'string.pattern.base': 'Formato de teléfono inválido'
  });

// Validador para parámetros de ID
export const userIdValidator = Joi.object({
  id: idSchema
});

// Validador para obtener usuarios (query params)
export const getUsersValidator = Joi.object({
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
  userType: Joi.string()
    .valid('consumer', 'business_owner', 'admin')
    .optional()
    .messages({
      'any.only': 'Tipo de usuario inválido'
    }),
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
  sortBy: Joi.string()
    .valid('createdAt', 'firstName', 'lastName', 'email', 'userType')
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

// Validador para actualizar usuario
export const updateUserValidator = Joi.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  phone: phoneSchema,
  dateOfBirth: Joi.date()
    .iso()
    .max('now')
    .optional()
    .messages({
      'date.max': 'La fecha de nacimiento no puede ser futura'
    }),
  // Campos que solo admin puede actualizar
  isActive: Joi.boolean()
    .optional(),
  isVerified: Joi.boolean()
    .optional(),
  userType: Joi.string()
    .valid('consumer', 'business_owner', 'admin')
    .optional()
    .messages({
      'any.only': 'Tipo de usuario inválido'
    })
});

// Validador para búsqueda de usuarios
export const searchUsersValidator = Joi.object({
  q: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'La búsqueda debe tener al menos 2 caracteres',
      'string.max': 'La búsqueda no puede tener más de 100 caracteres',
      'any.required': 'Término de búsqueda requerido'
    }),
  userType: Joi.string()
    .valid('consumer', 'business_owner', 'admin')
    .optional()
    .messages({
      'any.only': 'Tipo de usuario inválido'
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
    })
});

// Validador para estadísticas de usuarios
export const userStatsValidator = Joi.object({
  period: Joi.string()
    .valid('7d', '30d', '90d', '1y')
    .default('30d')
    .messages({
      'any.only': 'Período inválido. Opciones: 7d, 30d, 90d, 1y'
    })
});

// Validador para actualizar estado de usuario
export const updateUserStatusValidator = Joi.object({
  isActive: Joi.boolean()
    .required()
    .messages({
      'any.required': 'Estado activo/inactivo requerido'
    })
});

// Validador para actividad de usuario
export const userActivityValidator = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({
      'number.min': 'El límite debe ser mayor a 0',
      'number.max': 'El límite no puede ser mayor a 100'
    })
});

// Validador para subida de avatar
export const uploadAvatarValidator = Joi.object({
  // Multer manejará la validación del archivo
  // Aquí podríamos agregar validaciones adicionales si es necesario
}).unknown(true); // Permitir campos adicionales de multer

// Validador para parámetros de paginación general
export const paginationValidator = Joi.object({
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
    })
});

// Validador para filtros de fecha
export const dateRangeValidator = Joi.object({
  startDate: Joi.date()
    .iso()
    .optional()
    .messages({
      'date.format': 'Formato de fecha inválido'
    }),
  endDate: Joi.date()
    .iso()
    .greater(Joi.ref('startDate'))
    .optional()
    .messages({
      'date.format': 'Formato de fecha inválido',
      'date.greater': 'La fecha final debe ser posterior a la fecha inicial'
    })
});

export default {
  userIdValidator,
  getUsersValidator,
  updateUserValidator,
  searchUsersValidator,
  userStatsValidator,
  updateUserStatusValidator,
  userActivityValidator,
  uploadAvatarValidator,
  paginationValidator,
  dateRangeValidator
};