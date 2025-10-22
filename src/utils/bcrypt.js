import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import logger from './logger.js';

dotenv.config();

/**
 * Utilidades para manejo de hash de contraseñas con bcrypt
 */

const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;

/**
 * Generar hash de contraseña
 */
export const hashPassword = async (password) => {
  try {
    if (!password || typeof password !== 'string') {
      throw new Error('Contraseña inválida');
    }

    if (password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres');
    }

    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    const hash = await bcrypt.hash(password, salt);
    
    return hash;
  } catch (error) {
    logger.error('Error generando hash de contraseña:', error.message);
    throw new Error('Error procesando contraseña');
  }
};

/**
 * Verificar contraseña contra hash
 */
export const verifyPassword = async (password, hash) => {
  try {
    if (!password || !hash) {
      return false;
    }

    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error('Error verificando contraseña:', error.message);
    return false;
  }
};

/**
 * Validar fortaleza de contraseña
 */
export const validatePasswordStrength = (password) => {
  const errors = [];
  const warnings = [];

  if (!password || typeof password !== 'string') {
    errors.push('Contraseña requerida');
    return { isValid: false, errors, warnings, score: 0 };
  }

  let score = 0;

  // Longitud mínima
  if (password.length < 6) {
    errors.push('La contraseña debe tener al menos 6 caracteres');
  } else if (password.length >= 8) {
    score += 20;
  } else {
    score += 10;
  }

  // Contiene letras minúsculas
  if (/[a-z]/.test(password)) {
    score += 20;
  } else {
    warnings.push('Se recomienda incluir letras minúsculas');
  }

  // Contiene letras mayúsculas
  if (/[A-Z]/.test(password)) {
    score += 20;
  } else {
    warnings.push('Se recomienda incluir letras mayúsculas');
  }

  // Contiene números
  if (/[0-9]/.test(password)) {
    score += 20;
  } else {
    warnings.push('Se recomienda incluir números');
  }

  // Contiene caracteres especiales
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    score += 20;
  } else {
    warnings.push('Se recomienda incluir caracteres especiales');
  }

  // Longitud adicional
  if (password.length >= 12) {
    score += 10;
  }

  // Verificar patrones comunes débiles
  const commonWeakPatterns = [
    /^123+/,           // Números secuenciales
    /^abc+/i,          // Letras secuenciales
    /^qwerty/i,        // Teclado QWERTY
    /^password/i,      // Palabra "password"
    /^admin/i,         // Palabra "admin"
    /^(.)\\1{3,}/,     // Caracteres repetidos
  ];

  for (const pattern of commonWeakPatterns) {
    if (pattern.test(password)) {
      score = Math.max(0, score - 30);
      warnings.push('Evita patrones comunes o predecibles');
      break;
    }
  }

  // Determinar nivel de fortaleza
  let strength = 'muy_debil';
  if (score >= 80) {
    strength = 'muy_fuerte';
  } else if (score >= 60) {
    strength = 'fuerte';
  } else if (score >= 40) {
    strength = 'medio';
  } else if (score >= 20) {
    strength = 'debil';
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    score,
    strength
  };
};

/**
 * Generar contraseña aleatoria segura
 */
export const generateSecurePassword = (length = 12) => {
  try {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    
    const allChars = lowercase + uppercase + numbers + symbols;
    
    let password = '';
    
    // Asegurar al menos un carácter de cada tipo
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];
    
    // Completar el resto de la longitud
    for (let i = 4; i < length; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // Mezclar los caracteres
    return password.split('').sort(() => Math.random() - 0.5).join('');
  } catch (error) {
    logger.error('Error generando contraseña segura:', error.message);
    throw new Error('Error generando contraseña');
  }
};

/**
 * Verificar si una contraseña ha sido comprometida (simulado)
 * En un entorno real, esto podría consultar APIs como HaveIBeenPwned
 */
export const checkPasswordBreach = async (password) => {
  try {
    // Lista básica de contraseñas comunes comprometidas
    const commonPasswords = [
      'password', '123456', '123456789', 'qwerty', 'abc123',
      'password123', '12345678', '111111', '1234567890', 'admin',
      'letmein', 'welcome', 'monkey', 'dragon', 'sunshine',
      'princess', 'football', 'baseball', 'superman', 'master'
    ];

    const isCommon = commonPasswords.some(common => 
      password.toLowerCase().includes(common.toLowerCase())
    );

    return {
      isBreached: isCommon,
      message: isCommon ? 'Esta contraseña es muy común y puede estar comprometida' : null
    };
  } catch (error) {
    logger.error('Error verificando brecha de contraseña:', error.message);
    return { isBreached: false, message: null };
  }
};

/**
 * Comparar múltiples contraseñas (para verificar que no se reutilicen)
 */
export const comparePasswords = async (newPassword, previousHashes) => {
  try {
    if (!Array.isArray(previousHashes)) {
      return false;
    }

    for (const hash of previousHashes) {
      const isMatch = await verifyPassword(newPassword, hash);
      if (isMatch) {
        return true; // La contraseña ya fue usada antes
      }
    }

    return false; // Contraseña nueva
  } catch (error) {
    logger.error('Error comparando contraseñas:', error.message);
    return false;
  }
};

/**
 * Generar hash de verificación de integridad
 */
export const generateIntegrityHash = async (data) => {
  try {
    const dataString = typeof data === 'string' ? data : JSON.stringify(data);
    return await bcrypt.hash(dataString, 6); // Menos rounds para verificación de integridad
  } catch (error) {
    logger.error('Error generando hash de integridad:', error.message);
    throw new Error('Error generando hash de integridad');
  }
};

/**
 * Verificar hash de integridad
 */
export const verifyIntegrityHash = async (data, hash) => {
  try {
    const dataString = typeof data === 'string' ? data : JSON.stringify(data);
    return await bcrypt.compare(dataString, hash);
  } catch (error) {
    logger.error('Error verificando hash de integridad:', error.message);
    return false;
  }
};

/**
 * Obtener información del hash (rounds, etc.)
 */
export const getHashInfo = (hash) => {
  try {
    if (!hash || typeof hash !== 'string') {
      return null;
    }

    // Formato típico de bcrypt: $2a$rounds$salt+hash
    const parts = hash.split('$');
    
    if (parts.length !== 4) {
      return null;
    }

    return {
      algorithm: parts[1],
      rounds: parseInt(parts[2]),
      salt: parts[3].substring(0, 22),
      hash: parts[3].substring(22)
    };
  } catch (error) {
    logger.error('Error obteniendo información del hash:', error.message);
    return null;
  }
};

/**
 * Verificar si un hash necesita ser actualizado (por cambio en rounds)
 */
export const needsRehash = (hash) => {
  try {
    const info = getHashInfo(hash);
    
    if (!info) {
      return true; // Si no se puede parsear, necesita rehash
    }

    return info.rounds !== SALT_ROUNDS;
  } catch (error) {
    logger.error('Error verificando necesidad de rehash:', error.message);
    return true;
  }
};

export default {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  generateSecurePassword,
  checkPasswordBreach,
  comparePasswords,
  generateIntegrityHash,
  verifyIntegrityHash,
  getHashInfo,
  needsRehash
};