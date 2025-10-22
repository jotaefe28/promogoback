import { AuthService } from '../services/authService.js';
import User from '../models/User.js';
import { CommonErrors, asyncHandler } from '../middleware/errorHandler.js';
import { authLogger, securityLogger } from '../utils/logger.js';

/**
 * Controlador de autenticación
 */
export class AuthController {
  /**
   * Registrar nuevo usuario
   * POST /api/auth/register
   */
  static register = asyncHandler(async (req, res) => {
    const { email, password, firstName, lastName, userType, phone } = req.body;
    const ip = req.ip;

    // Validar tipo de usuario
    const validUserTypes = ['consumer', 'business_owner'];
    if (userType && !validUserTypes.includes(userType)) {
      throw CommonErrors.VALIDATION_ERROR('Tipo de usuario inválido');
    }

    // Registrar usuario
    const result = await AuthService.register({
      email,
      password,
      firstName,
      lastName,
      userType: userType || 'consumer',
      phone
    });

    // Log del registro
    authLogger.registrationSuccess(result.user.id, email, ip);

    res.status(201).json({
      success: true,
      message: result.message,
      data: {
        user: result.user
      }
    });
  });

  /**
   * Iniciar sesión
   * POST /api/auth/login
   */
  static login = asyncHandler(async (req, res) => {
    const { email, password, rememberMe } = req.body;
    const ip = req.ip;
    const userAgent = req.get('User-Agent');

    const result = await AuthService.login(email, password, ip, userAgent);

    // Si rememberMe es true, establecer cookie de refresh token
    if (rememberMe) {
      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 días
      });
    }

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      data: {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      }
    });
  });

  /**
   * Cerrar sesión
   * POST /api/auth/logout
   */
  static logout = asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    const accessToken = req.headers.authorization?.replace('Bearer ', '');
    const userId = req.user?.id;
    const ip = req.ip;

    // El refreshToken puede venir del body o de las cookies
    const tokenToUse = refreshToken || req.cookies?.refreshToken;

    if (!tokenToUse) {
      throw CommonErrors.VALIDATION_ERROR('Refresh token requerido');
    }

    await AuthService.logout(userId, accessToken, tokenToUse, ip);

    // Limpiar cookie si existe
    res.clearCookie('refreshToken');

    res.json({
      success: true,
      message: 'Sesión cerrada exitosamente'
    });
  });

  /**
   * Refrescar token de acceso
   * POST /api/auth/refresh
   */
  static refresh = asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    const ip = req.ip;

    // El refreshToken puede venir del body o de las cookies
    const tokenToUse = refreshToken || req.cookies?.refreshToken;

    if (!tokenToUse) {
      throw CommonErrors.VALIDATION_ERROR('Refresh token requerido');
    }

    const result = await AuthService.refreshToken(tokenToUse, ip);

    // Actualizar cookie si existe
    if (req.cookies?.refreshToken) {
      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 días
      });
    }

    res.json({
      success: true,
      message: 'Token refrescado exitosamente',
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      }
    });
  });

  /**
   * Verificar email
   * POST /api/auth/verify-email
   */
  static verifyEmail = asyncHandler(async (req, res) => {
    const { token } = req.body;

    if (!token) {
      throw CommonErrors.VALIDATION_ERROR('Token de verificación requerido');
    }

    const result = await AuthService.verifyEmail(token);

    res.json({
      success: true,
      message: result.message
    });
  });

  /**
   * Reenviar email de verificación
   * POST /api/auth/resend-verification
   */
  static resendVerification = asyncHandler(async (req, res) => {
    const { email } = req.body;

    if (!email) {
      throw CommonErrors.VALIDATION_ERROR('Email requerido');
    }

    // Buscar usuario
    const user = await User.findByEmail(email);
    if (!user) {
      // Por seguridad, no revelar si el email existe
      return res.json({
        success: true,
        message: 'Si el email existe y no está verificado, recibirás un nuevo email de verificación'
      });
    }

    // Verificar si ya está verificado
    if (user.isVerified) {
      return res.json({
        success: true,
        message: 'El email ya está verificado'
      });
    }

    // Generar nuevo token y reenviar
    const verificationToken = AuthService.generateVerificationToken();
    await AuthService.storeVerificationToken(user.id, verificationToken);
    await AuthService.sendVerificationEmail(user, verificationToken);

    res.json({
      success: true,
      message: 'Si el email existe y no está verificado, recibirás un nuevo email de verificación'
    });
  });

  /**
   * Solicitar recuperación de contraseña
   * POST /api/auth/forgot-password
   */
  static forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;
    const ip = req.ip;

    if (!email) {
      throw CommonErrors.VALIDATION_ERROR('Email requerido');
    }

    const result = await AuthService.requestPasswordReset(email, ip);

    res.json({
      success: true,
      message: result.message
    });
  });

  /**
   * Restablecer contraseña
   * POST /api/auth/reset-password
   */
  static resetPassword = asyncHandler(async (req, res) => {
    const { token, newPassword, confirmPassword } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      throw CommonErrors.VALIDATION_ERROR('Token, nueva contraseña y confirmación son requeridos');
    }

    if (newPassword !== confirmPassword) {
      throw CommonErrors.VALIDATION_ERROR('Las contraseñas no coinciden');
    }

    const result = await AuthService.resetPassword(token, newPassword);

    res.json({
      success: true,
      message: result.message
    });
  });

  /**
   * Cambiar contraseña (usuario autenticado)
   * POST /api/auth/change-password
   */
  static changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword || !confirmPassword) {
      throw CommonErrors.VALIDATION_ERROR('Contraseña actual, nueva contraseña y confirmación son requeridos');
    }

    if (newPassword !== confirmPassword) {
      throw CommonErrors.VALIDATION_ERROR('Las contraseñas no coinciden');
    }

    const result = await AuthService.changePassword(userId, currentPassword, newPassword);

    res.json({
      success: true,
      message: result.message
    });
  });

  /**
   * Obtener perfil del usuario autenticado
   * GET /api/auth/me
   */
  static getProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Remover datos sensibles
    const { password, ...userProfile } = user;

    res.json({
      success: true,
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Actualizar perfil del usuario
   * PUT /api/auth/profile
   */
  static updateProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { firstName, lastName, phone, dateOfBirth } = req.body;

    // Validar que el usuario existe
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Actualizar datos permitidos
    const updateData = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone;
    if (dateOfBirth !== undefined) updateData.dateOfBirth = dateOfBirth;

    const updatedUser = await User.update(userId, updateData);

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Perfil actualizado exitosamente',
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Eliminar cuenta del usuario
   * DELETE /api/auth/account
   */
  static deleteAccount = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { password, confirmDelete } = req.body;

    if (!password || confirmDelete !== 'DELETE') {
      throw CommonErrors.VALIDATION_ERROR('Contraseña y confirmación de eliminación requeridas');
    }

    // Verificar contraseña
    const user = await User.findById(userId);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    const isPasswordValid = await AuthService.verifyPassword(password, user.password);
    if (!isPasswordValid) {
      throw CommonErrors.UNAUTHORIZED('Contraseña incorrecta');
    }

    // Invalidar todas las sesiones
    await AuthService.invalidateAllUserSessions(userId);

    // Marcar cuenta como eliminada (soft delete)
    await User.update(userId, { 
      isActive: false, 
      deletedAt: new Date(),
      email: `deleted_${Date.now()}_${user.email}` // Para evitar conflictos
    });

    // Log de eliminación
    authLogger.accountDeleted(userId, user.email, req.ip);

    res.json({
      success: true,
      message: 'Cuenta eliminada exitosamente'
    });
  });

  /**
   * Verificar estado del token
   * GET /api/auth/verify-token
   */
  static verifyToken = asyncHandler(async (req, res) => {
    // Si llegamos aquí, el token es válido (pasó por el middleware de auth)
    const user = req.user;

    res.json({
      success: true,
      data: {
        valid: true,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          userType: user.userType,
          isVerified: user.isVerified
        }
      }
    });
  });

  /**
   * Obtener sesiones activas del usuario
   * GET /api/auth/sessions
   */
  static getSessions = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    // Esta funcionalidad requeriría almacenar información detallada de sesiones
    // Por simplicidad, retornamos información básica
    res.json({
      success: true,
      data: {
        sessions: [
          {
            current: true,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            lastActivity: new Date()
          }
        ]
      }
    });
  });

  /**
   * Cerrar todas las sesiones excepto la actual
   * POST /api/auth/logout-all
   */
  static logoutAll = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const currentRefreshToken = req.body.refreshToken || req.cookies?.refreshToken;

    // Invalidar todas las sesiones
    await AuthService.invalidateAllUserSessions(userId);

    // Si hay un refresh token actual, restaurarlo
    if (currentRefreshToken) {
      await AuthService.storeRefreshToken(userId, currentRefreshToken);
    }

    res.json({
      success: true,
      message: 'Todas las demás sesiones han sido cerradas'
    });
  });

  /**
   * Validar disponibilidad de email
   * POST /api/auth/check-email
   */
  static checkEmailAvailability = asyncHandler(async (req, res) => {
    const { email } = req.body;

    if (!email) {
      throw CommonErrors.VALIDATION_ERROR('Email requerido');
    }

    const existingUser = await User.findByEmail(email);
    const available = !existingUser;

    res.json({
      success: true,
      data: {
        email,
        available
      }
    });
  });
}

export default AuthController;