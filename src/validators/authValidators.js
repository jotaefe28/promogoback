import Joi from 'joi';

/**
 * Validadores para rutas de autenticación
 */

// Esquemas base reutilizables
const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .required()
  .messages({
    'string.email': 'Debe ser un email válido',
    'any.required': 'El email es requerido'
  });

const passwordSchema = Joi.string()
  .min(8)
  .max(128)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/)
  .required()
  .messages({
    'string.min': 'La contraseña debe tener al menos 8 caracteres',
    'string.max': 'La contraseña no puede tener más de 128 caracteres',
    'string.pattern.base': 'La contraseña debe contener al menos una minúscula, una mayúscula, un número y un carácter especial',
    'any.required': 'La contraseña es requerida'
  });

const nameSchema = Joi.string()
  .min(2)
  .max(50)
  .pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
  .required()
  .messages({
    'string.min': 'Debe tener al menos 2 caracteres',
    'string.max': 'No puede tener más de 50 caracteres',
    'string.pattern.base': 'Solo se permiten letras y espacios',
    'any.required': 'Este campo es requerido'
  });

const phoneSchema = Joi.string()
  .pattern(/^\+?[1-9]\d{1,14}$/)
  .optional()
  .messages({
    'string.pattern.base': 'Formato de teléfono inválido'
  });

// Validador para registro
export const registerValidator = Joi.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: nameSchema,
  lastName: nameSchema,
  userType: Joi.string()
    .valid('consumer', 'business_owner')
    .default('consumer')
    .messages({
      'any.only': 'Tipo de usuario inválido'
    }),
  phone: phoneSchema,
  dateOfBirth: Joi.date()
    .iso()
    .max('now')
    .optional()
    .messages({
      'date.max': 'La fecha de nacimiento no puede ser futura'
    }),
  acceptTerms: Joi.boolean()
    .valid(true)
    .required()
    .messages({
      'any.only': 'Debe aceptar los términos y condiciones'
    })
});

// Validador para login
export const loginValidator = Joi.object({
  email: emailSchema,
  password: Joi.string()
    .required()
    .messages({
      'any.required': 'La contraseña es requerida'
    }),
  rememberMe: Joi.boolean()
    .default(false)
});

// Validador para refresh token
export const refreshTokenValidator = Joi.object({
  refreshToken: Joi.string()
    .optional()
    .messages({
      'string.base': 'Token de refresco inválido'
    })
});

// Validador para verificación de email
export const verifyEmailValidator = Joi.object({
  token: Joi.string()
    .required()
    .messages({
      'any.required': 'Token de verificación requerido'
    })
});

// Validador para reenvío de verificación
export const resendVerificationValidator = Joi.object({
  email: emailSchema
});

// Validador para forgot password
export const forgotPasswordValidator = Joi.object({
  email: emailSchema
});

// Validador para reset password
export const resetPasswordValidator = Joi.object({
  token: Joi.string()
    .required()
    .messages({
      'any.required': 'Token de reset requerido'
    }),
  newPassword: passwordSchema,
  confirmPassword: Joi.string()
    .valid(Joi.ref('newPassword'))
    .required()
    .messages({
      'any.only': 'Las contraseñas no coinciden',
      'any.required': 'Confirmación de contraseña requerida'
    })
});

// Validador para cambio de contraseña
export const changePasswordValidator = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({
      'any.required': 'Contraseña actual requerida'
    }),
  newPassword: passwordSchema,
  confirmPassword: Joi.string()
    .valid(Joi.ref('newPassword'))
    .required()
    .messages({
      'any.only': 'Las contraseñas no coinciden',
      'any.required': 'Confirmación de contraseña requerida'
    })
});

// Validador para actualización de perfil
export const updateProfileValidator = Joi.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  phone: phoneSchema,
  dateOfBirth: Joi.date()
    .iso()
    .max('now')
    .optional()
    .messages({
      'date.max': 'La fecha de nacimiento no puede ser futura'
    })
});

// Validador para eliminación de cuenta
export const deleteAccountValidator = Joi.object({
  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Contraseña requerida para eliminar cuenta'
    }),
  confirmDelete: Joi.string()
    .valid('DELETE')
    .required()
    .messages({
      'any.only': 'Debe escribir "DELETE" para confirmar',
      'any.required': 'Confirmación requerida'
    })
});

// Validador para verificación de disponibilidad de email
export const checkEmailValidator = Joi.object({
  email: emailSchema
});

// Validador para logout
export const logoutValidator = Joi.object({
  refreshToken: Joi.string()
    .optional()
});

// Validador para cerrar todas las sesiones
export const logoutAllValidator = Joi.object({
  refreshToken: Joi.string()
    .optional()
});

export default {
  registerValidator,
  loginValidator,
  refreshTokenValidator,
  verifyEmailValidator,
  resendVerificationValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  changePasswordValidator,
  updateProfileValidator,
  deleteAccountValidator,
  checkEmailValidator,
  logoutValidator,
  logoutAllValidator
};