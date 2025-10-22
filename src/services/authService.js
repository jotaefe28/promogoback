import User from '../models/User.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken, blacklistToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/bcrypt.js';
import { CommonErrors } from '../middleware/errorHandler.js';
import { authLogger, securityLogger } from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { sendEmail } from './emailService.js';
import crypto from 'crypto';

/**
 * Servicio de autenticación y gestión de usuarios
 */
export class AuthService {
  /**
   * Registrar nuevo usuario
   */
  static async register(userData, userType = 'consumer') {
    const { email, password, firstName, lastName, ...otherData } = userData;

    // Verificar si el usuario ya existe
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      throw CommonErrors.ALREADY_EXISTS('Usuario', 'Ya existe un usuario con este email');
    }

    // Validar fortaleza de contraseña
    this.validatePasswordStrength(password);

    // Hash de la contraseña
    const hashedPassword = await hashPassword(password);

    // Crear usuario
    const newUser = await User.create({
      email,
      password: hashedPassword,
      firstName,
      lastName,
      userType,
      isActive: true,
      isVerified: false,
      ...otherData
    });

    // Generar token de verificación
    const verificationToken = this.generateVerificationToken();
    await this.storeVerificationToken(newUser.id, verificationToken);

    // Enviar email de verificación
    await this.sendVerificationEmail(newUser, verificationToken);

    // Log del registro
    authLogger.registrationSuccess(newUser.id, newUser.email);

    // Remover datos sensibles antes de retornar
    const { password: _, ...userWithoutPassword } = newUser;

    return {
      user: userWithoutPassword,
      message: 'Usuario registrado exitosamente. Revisa tu email para verificar tu cuenta.'
    };
  }

  /**
   * Iniciar sesión
   */
  static async login(email, password, ip = null, userAgent = null) {
    try {
      // Buscar usuario por email
      const user = await User.findByEmail(email);
      if (!user) {
        authLogger.loginFailure(email, ip, 'Usuario no encontrado');
        throw CommonErrors.UNAUTHORIZED('Credenciales inválidas');
      }

      // Verificar si la cuenta está activa
      if (!user.isActive) {
        authLogger.loginFailure(email, ip, 'Cuenta desactivada');
        throw CommonErrors.FORBIDDEN('Cuenta desactivada');
      }

      // Verificar si la cuenta está bloqueada
      const isLocked = await this.isAccountLocked(user.id);
      if (isLocked) {
        authLogger.loginFailure(email, ip, 'Cuenta bloqueada');
        throw CommonErrors.FORBIDDEN('Cuenta temporalmente bloqueada por múltiples intentos fallidos');
      }

      // Verificar contraseña
      const isPasswordValid = await verifyPassword(password, user.password);
      if (!isPasswordValid) {
        await this.handleFailedLogin(user.id, email, ip);
        authLogger.loginFailure(email, ip, 'Contraseña incorrecta');
        throw CommonErrors.UNAUTHORIZED('Credenciales inválidas');
      }

      // Limpiar intentos fallidos
      await this.clearFailedAttempts(user.id);

      // Generar tokens
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      // Almacenar refresh token
      await this.storeRefreshToken(user.id, refreshToken);

      // Actualizar información de login
      await User.updateLoginInfo(user.id, ip, userAgent);

      // Log exitoso
      authLogger.loginSuccess(user.id, email, ip);

      // Remover datos sensibles
      const { password: _, ...userWithoutPassword } = user;

      return {
        user: userWithoutPassword,
        accessToken,
        refreshToken,
        expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m'
      };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      
      authLogger.loginFailure(email, ip, 'Error interno');
      throw CommonErrors.SERVICE_UNAVAILABLE('Error interno de autenticación');
    }
  }

  /**
   * Cerrar sesión
   */
  static async logout(userId, accessToken, refreshToken, ip = null) {
    try {
      // Blacklist access token
      await blacklistToken(accessToken);

      // Remover refresh token
      await this.removeRefreshToken(userId, refreshToken);

      // Log de logout
      authLogger.logout(userId, ip);

      return { message: 'Sesión cerrada exitosamente' };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al cerrar sesión');
    }
  }

  /**
   * Refrescar token de acceso
   */
  static async refreshToken(refreshToken, ip = null) {
    try {
      // Verificar refresh token
      const decoded = verifyRefreshToken(refreshToken);
      
      // Verificar si el token está almacenado
      const isStored = await this.isRefreshTokenStored(decoded.userId, refreshToken);
      if (!isStored) {
        securityLogger.invalidToken(refreshToken, ip, 'refresh');
        throw CommonErrors.TOKEN_INVALID('Refresh token inválido');
      }

      // Obtener usuario actualizado
      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        throw CommonErrors.UNAUTHORIZED('Usuario no válido');
      }

      // Generar nuevo access token
      const newAccessToken = generateAccessToken(user);
      
      // Opcionalmente rotar refresh token
      let newRefreshToken = refreshToken;
      if (process.env.ROTATE_REFRESH_TOKENS === 'true') {
        newRefreshToken = generateRefreshToken(user);
        await this.removeRefreshToken(decoded.userId, refreshToken);
        await this.storeRefreshToken(decoded.userId, newRefreshToken);
      }

      // Log del refresh
      authLogger.tokenRefresh(user.id, ip);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m'
      };

    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw CommonErrors.TOKEN_EXPIRED();
      }
      if (error.name === 'JsonWebTokenError') {
        throw CommonErrors.TOKEN_INVALID();
      }
      if (error.isOperational) {
        throw error;
      }
      
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al refrescar token');
    }
  }

  /**
   * Verificar email
   */
  static async verifyEmail(token) {
    try {
      // Buscar token de verificación
      const userId = await this.getVerificationToken(token);
      if (!userId) {
        throw CommonErrors.TOKEN_INVALID('Token de verificación inválido o expirado');
      }

      // Actualizar usuario como verificado
      await User.update(userId, { isVerified: true });

      // Remover token de verificación
      await this.removeVerificationToken(token);

      // Log de verificación
      authLogger.emailVerified(userId);

      return { message: 'Email verificado exitosamente' };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al verificar email');
    }
  }

  /**
   * Solicitar recuperación de contraseña
   */
  static async requestPasswordReset(email, ip = null) {
    try {
      const user = await User.findByEmail(email);
      if (!user) {
        // Por seguridad, no revelar si el email existe
        return { message: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña' };
      }

      // Generar token de reset
      const resetToken = this.generateResetToken();
      await this.storeResetToken(user.id, resetToken);

      // Enviar email de reset
      await this.sendPasswordResetEmail(user, resetToken);

      // Log de solicitud
      authLogger.passwordResetRequested(user.id, email, ip);

      return { message: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña' };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al procesar solicitud de reset');
    }
  }

  /**
   * Restablecer contraseña
   */
  static async resetPassword(token, newPassword) {
    try {
      // Verificar token de reset
      const userId = await this.getResetToken(token);
      if (!userId) {
        throw CommonErrors.TOKEN_INVALID('Token de reset inválido o expirado');
      }

      // Validar nueva contraseña
      this.validatePasswordStrength(newPassword);

      // Hash de nueva contraseña
      const hashedPassword = await hashPassword(newPassword);

      // Actualizar contraseña
      await User.update(userId, { password: hashedPassword });

      // Remover token de reset
      await this.removeResetToken(token);

      // Invalidar todas las sesiones activas
      await this.invalidateAllUserSessions(userId);

      // Log de cambio de contraseña
      authLogger.passwordReset(userId);

      return { message: 'Contraseña restablecida exitosamente' };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al restablecer contraseña');
    }
  }

  /**
   * Cambiar contraseña (usuario autenticado)
   */
  static async changePassword(userId, currentPassword, newPassword) {
    try {
      // Obtener usuario
      const user = await User.findById(userId);
      if (!user) {
        throw CommonErrors.NOT_FOUND('Usuario');
      }

      // Verificar contraseña actual
      const isCurrentPasswordValid = await verifyPassword(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        throw CommonErrors.UNAUTHORIZED('Contraseña actual incorrecta');
      }

      // Validar nueva contraseña
      this.validatePasswordStrength(newPassword);

      // Verificar que la nueva contraseña sea diferente
      const isSamePassword = await verifyPassword(newPassword, user.password);
      if (isSamePassword) {
        throw CommonErrors.VALIDATION_ERROR('La nueva contraseña debe ser diferente a la actual');
      }

      // Hash de nueva contraseña
      const hashedPassword = await hashPassword(newPassword);

      // Actualizar contraseña
      await User.update(userId, { password: hashedPassword });

      // Log de cambio
      authLogger.passwordChanged(userId);

      return { message: 'Contraseña cambiada exitosamente' };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.SERVICE_UNAVAILABLE('Error al cambiar contraseña');
    }
  }

  /**
   * Validar fortaleza de contraseña
   */
  static validatePasswordStrength(password) {
    if (!password || password.length < 8) {
      throw CommonErrors.VALIDATION_ERROR('La contraseña debe tener al menos 8 caracteres');
    }

    if (!/(?=.*[a-z])/.test(password)) {
      throw CommonErrors.VALIDATION_ERROR('La contraseña debe contener al menos una letra minúscula');
    }

    if (!/(?=.*[A-Z])/.test(password)) {
      throw CommonErrors.VALIDATION_ERROR('La contraseña debe contener al menos una letra mayúscula');
    }

    if (!/(?=.*\d)/.test(password)) {
      throw CommonErrors.VALIDATION_ERROR('La contraseña debe contener al menos un número');
    }

    if (!/(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/.test(password)) {
      throw CommonErrors.VALIDATION_ERROR('La contraseña debe contener al menos un carácter especial');
    }

    // Lista de contraseñas comunes prohibidas
    const commonPasswords = [
      'password', 'Password', 'PASSWORD', '12345678', 'qwerty',
      'abc123', 'password123', 'admin', 'letmein', 'welcome'
    ];

    if (commonPasswords.includes(password)) {
      throw CommonErrors.VALIDATION_ERROR('Contraseña demasiado común');
    }
  }

  /**
   * Manejar intento de login fallido
   */
  static async handleFailedLogin(userId, email, ip) {
    const key = `failed_attempts:${userId}`;
    const attempts = await redisClient.incr(key);
    
    if (attempts === 1) {
      await redisClient.expire(key, 900); // 15 minutos
    }

    if (attempts >= 5) {
      await this.lockAccount(userId, email, ip);
    }
  }

  /**
   * Limpiar intentos fallidos
   */
  static async clearFailedAttempts(userId) {
    await redisClient.del(`failed_attempts:${userId}`);
  }

  /**
   * Verificar si la cuenta está bloqueada
   */
  static async isAccountLocked(userId) {
    const lockKey = `account_locked:${userId}`;
    return await redisClient.exists(lockKey);
  }

  /**
   * Bloquear cuenta
   */
  static async lockAccount(userId, email, ip) {
    const lockKey = `account_locked:${userId}`;
    await redisClient.setex(lockKey, 1800, 'locked'); // 30 minutos

    securityLogger.accountLocked(userId, email, ip, 5);
  }

  /**
   * Almacenar refresh token
   */
  static async storeRefreshToken(userId, refreshToken) {
    const key = `refresh_token:${userId}:${crypto.createHash('sha256').update(refreshToken).digest('hex')}`;
    const expiresIn = parseInt(process.env.JWT_REFRESH_EXPIRES_IN?.replace('d', '')) * 24 * 60 * 60 || 604800; // 7 días
    await redisClient.setex(key, expiresIn, JSON.stringify({ userId, createdAt: Date.now() }));
  }

  /**
   * Verificar si refresh token está almacenado
   */
  static async isRefreshTokenStored(userId, refreshToken) {
    const key = `refresh_token:${userId}:${crypto.createHash('sha256').update(refreshToken).digest('hex')}`;
    return await redisClient.exists(key);
  }

  /**
   * Remover refresh token
   */
  static async removeRefreshToken(userId, refreshToken) {
    const key = `refresh_token:${userId}:${crypto.createHash('sha256').update(refreshToken).digest('hex')}`;
    await redisClient.del(key);
  }

  /**
   * Invalidar todas las sesiones de un usuario
   */
  static async invalidateAllUserSessions(userId) {
    const pattern = `refresh_token:${userId}:*`;
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  }

  /**
   * Generar token de verificación
   */
  static generateVerificationToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Almacenar token de verificación
   */
  static async storeVerificationToken(userId, token) {
    const key = `verification_token:${token}`;
    await redisClient.setex(key, 86400, userId); // 24 horas
  }

  /**
   * Obtener userId del token de verificación
   */
  static async getVerificationToken(token) {
    const key = `verification_token:${token}`;
    return await redisClient.get(key);
  }

  /**
   * Remover token de verificación
   */
  static async removeVerificationToken(token) {
    const key = `verification_token:${token}`;
    await redisClient.del(key);
  }

  /**
   * Generar token de reset
   */
  static generateResetToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Almacenar token de reset
   */
  static async storeResetToken(userId, token) {
    const key = `reset_token:${token}`;
    await redisClient.setex(key, 3600, userId); // 1 hora
  }

  /**
   * Obtener userId del token de reset
   */
  static async getResetToken(token) {
    const key = `reset_token:${token}`;
    return await redisClient.get(key);
  }

  /**
   * Remover token de reset
   */
  static async removeResetToken(token) {
    const key = `reset_token:${token}`;
    await redisClient.del(key);
  }

  /**
   * Enviar email de verificación
   */
  static async sendVerificationEmail(user, token) {
    const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
    
    await sendEmail({
      to: user.email,
      subject: 'Verifica tu cuenta en PromoGo',
      template: 'verification',
      context: {
        firstName: user.firstName,
        verificationUrl
      }
    });
  }

  /**
   * Enviar email de reset de contraseña
   */
  static async sendPasswordResetEmail(user, token) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    
    await sendEmail({
      to: user.email,
      subject: 'Restablece tu contraseña - PromoGo',
      template: 'password-reset',
      context: {
        firstName: user.firstName,
        resetUrl
      }
    });
  }
}

export default AuthService;