import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import logger from './logger.js';

dotenv.config();

/**
 * Utilidades para manejo de JWT
 */

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const JWT_EXPIRE = process.env.JWT_EXPIRE || '15m';
const JWT_REFRESH_EXPIRE = process.env.JWT_REFRESH_EXPIRE || '7d';

if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
  throw new Error('JWT secrets are required in environment variables');
}

/**
 * Generar token de acceso
 */
export const generateAccessToken = (payload) => {
  try {
    return jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_EXPIRE,
      issuer: 'promogo-backend',
      audience: 'promogo-client'
    });
  } catch (error) {
    logger.error('Error generando access token:', error.message);
    throw new Error('Error generando token de acceso');
  }
};

/**
 * Generar refresh token
 */
export const generateRefreshToken = (payload) => {
  try {
    return jwt.sign(payload, JWT_REFRESH_SECRET, {
      expiresIn: JWT_REFRESH_EXPIRE,
      issuer: 'promogo-backend',
      audience: 'promogo-client'
    });
  } catch (error) {
    logger.error('Error generando refresh token:', error.message);
    throw new Error('Error generando refresh token');
  }
};

/**
 * Generar par de tokens (access + refresh)
 */
export const generateTokenPair = (user) => {
  try {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      emailVerified: user.emailVerified
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken({ id: user.id, email: user.email });

    return {
      accessToken,
      refreshToken,
      expiresIn: JWT_EXPIRE,
      tokenType: 'Bearer'
    };
  } catch (error) {
    logger.error('Error generando par de tokens:', error.message);
    throw new Error('Error generando tokens');
  }
};

/**
 * Verificar access token
 */
export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET, {
      issuer: 'promogo-backend',
      audience: 'promogo-client'
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token expirado');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Token inválido');
    } else if (error.name === 'NotBeforeError') {
      throw new Error('Token no válido aún');
    }
    
    logger.error('Error verificando access token:', error.message);
    throw new Error('Error verificando token');
  }
};

/**
 * Verificar refresh token
 */
export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET, {
      issuer: 'promogo-backend',
      audience: 'promogo-client'
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Refresh token expirado');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Refresh token inválido');
    }
    
    logger.error('Error verificando refresh token:', error.message);
    throw new Error('Error verificando refresh token');
  }
};

/**
 * Decodificar token sin verificar (útil para debugging)
 */
export const decodeToken = (token) => {
  try {
    return jwt.decode(token, { complete: true });
  } catch (error) {
    logger.error('Error decodificando token:', error.message);
    return null;
  }
};

/**
 * Extraer token del header Authorization
 */
export const extractTokenFromHeader = (authHeader) => {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
};

/**
 * Verificar si un token está próximo a expirar
 */
export const isTokenExpiringSoon = (token, minutesThreshold = 5) => {
  try {
    const decoded = decodeToken(token);
    
    if (!decoded || !decoded.payload.exp) {
      return false;
    }

    const expirationTime = decoded.payload.exp * 1000; // Convertir a milliseconds
    const currentTime = Date.now();
    const timeUntilExpiration = expirationTime - currentTime;
    const thresholdMs = minutesThreshold * 60 * 1000;

    return timeUntilExpiration <= thresholdMs && timeUntilExpiration > 0;
  } catch (error) {
    logger.error('Error verificando expiración de token:', error.message);
    return false;
  }
};

/**
 * Obtener tiempo restante de vida del token en segundos
 */
export const getTokenRemainingTime = (token) => {
  try {
    const decoded = decodeToken(token);
    
    if (!decoded || !decoded.payload.exp) {
      return 0;
    }

    const expirationTime = decoded.payload.exp * 1000;
    const currentTime = Date.now();
    const remainingTime = Math.max(0, expirationTime - currentTime);

    return Math.floor(remainingTime / 1000); // Retornar en segundos
  } catch (error) {
    logger.error('Error obteniendo tiempo restante del token:', error.message);
    return 0;
  }
};

/**
 * Generar token de verificación de email
 */
export const generateEmailVerificationToken = (email, userId) => {
  try {
    return jwt.sign(
      { email, userId, type: 'email_verification' },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
  } catch (error) {
    logger.error('Error generando token de verificación:', error.message);
    throw new Error('Error generando token de verificación');
  }
};

/**
 * Verificar token de verificación de email
 */
export const verifyEmailVerificationToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    if (decoded.type !== 'email_verification') {
      throw new Error('Tipo de token inválido');
    }

    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token de verificación expirado');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Token de verificación inválido');
    }
    
    logger.error('Error verificando token de email:', error.message);
    throw new Error('Error verificando token de verificación');
  }
};

/**
 * Generar token de reset de contraseña
 */
export const generatePasswordResetToken = (email, userId) => {
  try {
    return jwt.sign(
      { email, userId, type: 'password_reset' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  } catch (error) {
    logger.error('Error generando token de reset:', error.message);
    throw new Error('Error generando token de reset');
  }
};

/**
 * Verificar token de reset de contraseña
 */
export const verifyPasswordResetToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    if (decoded.type !== 'password_reset') {
      throw new Error('Tipo de token inválido');
    }

    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token de reset expirado');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Token de reset inválido');
    }
    
    logger.error('Error verificando token de reset:', error.message);
    throw new Error('Error verificando token de reset');
  }
};

/**
 * Invalidar token (agregar a blacklist en Redis)
 */
export const blacklistToken = async (token, redisClient) => {
  try {
    const decoded = decodeToken(token);
    
    if (!decoded || !decoded.payload.exp) {
      return false;
    }

    const expirationTime = decoded.payload.exp;
    const currentTime = Math.floor(Date.now() / 1000);
    const ttl = expirationTime - currentTime;

    if (ttl > 0) {
      const tokenId = decoded.payload.jti || token.slice(-20); // Usar los últimos 20 caracteres como ID
      await redisClient.setEx(`blacklist:${tokenId}`, ttl, 'true');
      return true;
    }

    return false;
  } catch (error) {
    logger.error('Error agregando token a blacklist:', error.message);
    return false;
  }
};

/**
 * Verificar si un token está en blacklist
 */
export const isTokenBlacklisted = async (token, redisClient) => {
  try {
    const decoded = decodeToken(token);
    
    if (!decoded) {
      return true; // Si no se puede decodificar, considerarlo inválido
    }

    const tokenId = decoded.payload.jti || token.slice(-20);
    const isBlacklisted = await redisClient.exists(`blacklist:${tokenId}`);
    
    return isBlacklisted === 1;
  } catch (error) {
    logger.error('Error verificando blacklist de token:', error.message);
    return true; // En caso de error, considerarlo como blacklisted por seguridad
  }
};

export default {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  extractTokenFromHeader,
  isTokenExpiringSoon,
  getTokenRemainingTime,
  generateEmailVerificationToken,
  verifyEmailVerificationToken,
  generatePasswordResetToken,
  verifyPasswordResetToken,
  blacklistToken,
  isTokenBlacklisted
};