import BaseModel from './BaseModel.js';
import bcrypt from 'bcryptjs';
import logger from '../utils/logger.js';

/**
 * Modelo User - Gestión de usuarios del sistema
 */
class User extends BaseModel {
  constructor() {
    super('users', 'id');
  }

  /**
   * Crear nuevo usuario con hash de contraseña
   */
  async create(userData) {
    try {
      // Hash de la contraseña si se proporciona
      if (userData.password) {
        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
        userData.password = await bcrypt.hash(userData.password, saltRounds);
      }

      // Agregar timestamps
      userData.createdAt = new Date();
      userData.updatedAt = new Date();
      userData.emailVerified = false;
      userData.isActive = true;

      const user = await super.create(userData);
      
      // Eliminar password del objeto retornado
      if (user && user.password) {
        delete user.password;
      }
      
      logger.info(`Usuario creado: ${user.email} (ID: ${user.id})`);
      return user;
    } catch (error) {
      logger.error('Error creando usuario:', error.message);
      throw error;
    }
  }

  /**
   * Encontrar usuario por email
   */
  async findByEmail(email) {
    try {
      return await this.findOne('email = ? AND deletedAt IS NULL', [email]);
    } catch (error) {
      logger.error('Error buscando usuario por email:', error.message);
      throw error;
    }
  }

  /**
   * Encontrar usuario por email (incluyendo password para autenticación)
   */
  async findByEmailWithPassword(email) {
    try {
      const user = await this.findOne('email = ? AND deletedAt IS NULL', [email]);
      return user;
    } catch (error) {
      logger.error('Error buscando usuario con password:', error.message);
      throw error;
    }
  }

  /**
   * Verificar credenciales de usuario
   */
  async verifyCredentials(email, password) {
    try {
      const user = await this.findByEmailWithPassword(email);
      
      if (!user) {
        return { success: false, message: 'Usuario no encontrado' };
      }

      if (!user.isActive) {
        return { success: false, message: 'Cuenta desactivada' };
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      
      if (!isValidPassword) {
        return { success: false, message: 'Contraseña incorrecta' };
      }

      // Eliminar password del objeto retornado
      delete user.password;
      
      return { success: true, user };
    } catch (error) {
      logger.error('Error verificando credenciales:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar contraseña
   */
  async updatePassword(userId, newPassword) {
    try {
      const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
      
      await this.update(userId, { 
        password: hashedPassword,
        updatedAt: new Date()
      });
      
      logger.info(`Contraseña actualizada para usuario ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando contraseña:', error.message);
      throw error;
    }
  }

  /**
   * Verificar email
   */
  async verifyEmail(userId) {
    try {
      await this.update(userId, { 
        emailVerified: true,
        emailVerifiedAt: new Date(),
        updatedAt: new Date()
      });
      
      logger.info(`Email verificado para usuario ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error verificando email:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar último login
   */
  async updateLastLogin(userId, loginData = {}) {
    try {
      const updateData = {
        lastLoginAt: new Date(),
        lastLoginIp: loginData.ip || null,
        lastLoginUserAgent: loginData.userAgent || null,
        updatedAt: new Date()
      };

      await this.update(userId, updateData);
      return true;
    } catch (error) {
      logger.error('Error actualizando último login:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar ubicación del usuario
   */
  async updateLocation(userId, locationData) {
    try {
      const updateData = {
        location: JSON.stringify(locationData),
        updatedAt: new Date()
      };

      await this.update(userId, updateData);
      logger.info(`Ubicación actualizada para usuario ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando ubicación:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar preferencias del usuario
   */
  async updatePreferences(userId, preferences) {
    try {
      const updateData = {
        preferences: JSON.stringify(preferences),
        updatedAt: new Date()
      };

      await this.update(userId, updateData);
      logger.info(`Preferencias actualizadas para usuario ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando preferencias:', error.message);
      throw error;
    }
  }

  /**
   * Obtener perfil completo del usuario
   */
  async getProfile(userId) {
    try {
      const user = await this.findById(userId);
      
      if (!user) {
        return null;
      }

      // Parsear JSON fields
      if (user.location && typeof user.location === 'string') {
        user.location = JSON.parse(user.location);
      }
      
      if (user.preferences && typeof user.preferences === 'string') {
        user.preferences = JSON.parse(user.preferences);
      }

      // Eliminar campos sensibles
      delete user.password;
      delete user.resetPasswordToken;
      delete user.resetPasswordExpires;
      
      // Obtener estadísticas del usuario
      const stats = await this.getUserStats(userId);
      user.stats = stats;

      return user;
    } catch (error) {
      logger.error('Error obteniendo perfil de usuario:', error.message);
      throw error;
    }
  }

  /**
   * Obtener estadísticas del usuario
   */
  async getUserStats(userId) {
    try {
      const queries = await Promise.all([
        // Total de cupones generados
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE userId = ?',
          [userId]
        ),
        // Cupones usados
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE userId = ? AND status = "used"',
          [userId]
        ),
        // Promociones favoritas
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM user_favorites WHERE userId = ?',
          [userId]
        ),
        // Ahorros totales (suma de descuentos de cupones usados)
        this.executeCustomQuery(`
          SELECT COALESCE(SUM(p.discountValue), 0) as total 
          FROM coupons c 
          JOIN promotions p ON c.promotionId = p.id 
          WHERE c.userId = ? AND c.status = 'used'
        `, [userId])
      ]);

      return {
        totalCoupons: queries[0][0].total,
        usedCoupons: queries[1][0].total,
        favorites: queries[2][0].total,
        totalSavings: queries[3][0].total || 0
      };
    } catch (error) {
      logger.error('Error obteniendo estadísticas de usuario:', error.message);
      return {
        totalCoupons: 0,
        usedCoupons: 0,
        favorites: 0,
        totalSavings: 0
      };
    }
  }

  /**
   * Buscar usuarios por rol
   */
  async findByRole(role, options = {}) {
    try {
      const where = 'role = ? AND deletedAt IS NULL AND isActive = 1';
      return await this.findAll({
        ...options,
        where,
        whereParams: [role]
      });
    } catch (error) {
      logger.error('Error buscando usuarios por rol:', error.message);
      throw error;
    }
  }

  /**
   * Desactivar usuario (soft delete)
   */
  async deactivate(userId) {
    try {
      await this.update(userId, { 
        isActive: false,
        deactivatedAt: new Date(),
        updatedAt: new Date()
      });
      
      logger.info(`Usuario desactivado ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error desactivando usuario:', error.message);
      throw error;
    }
  }

  /**
   * Reactivar usuario
   */
  async reactivate(userId) {
    try {
      await this.update(userId, { 
        isActive: true,
        deactivatedAt: null,
        updatedAt: new Date()
      });
      
      logger.info(`Usuario reactivado ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error reactivando usuario:', error.message);
      throw error;
    }
  }

  /**
   * Agregar promoción a favoritos
   */
  async addToFavorites(userId, promotionId) {
    try {
      // Verificar si ya existe
      const exists = await this.executeCustomQuery(
        'SELECT id FROM user_favorites WHERE userId = ? AND promotionId = ?',
        [userId, promotionId]
      );

      if (exists.length > 0) {
        return { success: false, message: 'Ya está en favoritos' };
      }

      await this.executeCustomQuery(
        'INSERT INTO user_favorites (userId, promotionId, createdAt) VALUES (?, ?, ?)',
        [userId, promotionId, new Date()]
      );

      logger.info(`Promoción ${promotionId} agregada a favoritos del usuario ${userId}`);
      return { success: true, message: 'Agregado a favoritos' };
    } catch (error) {
      logger.error('Error agregando a favoritos:', error.message);
      throw error;
    }
  }

  /**
   * Eliminar de favoritos
   */
  async removeFromFavorites(userId, promotionId) {
    try {
      const result = await this.executeCustomQuery(
        'DELETE FROM user_favorites WHERE userId = ? AND promotionId = ?',
        [userId, promotionId]
      );

      if (result.affectedRows === 0) {
        return { success: false, message: 'No estaba en favoritos' };
      }

      logger.info(`Promoción ${promotionId} eliminada de favoritos del usuario ${userId}`);
      return { success: true, message: 'Eliminado de favoritos' };
    } catch (error) {
      logger.error('Error eliminando de favoritos:', error.message);
      throw error;
    }
  }

  /**
   * Obtener promociones favoritas
   */
  async getFavorites(userId, options = {}) {
    try {
      const { page = 1, limit = 20 } = options;
      const offset = (page - 1) * limit;

      // Contar total
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM user_favorites uf 
        JOIN promotions p ON uf.promotionId = p.id 
        WHERE uf.userId = ? AND p.status = 'active'
      `;
      const countResult = await this.executeCustomQuery(countQuery, [userId]);
      const total = countResult[0].total;

      // Obtener datos
      const dataQuery = `
        SELECT p.*, b.name as businessName, b.logo as businessLogo
        FROM user_favorites uf 
        JOIN promotions p ON uf.promotionId = p.id 
        JOIN businesses b ON p.businessId = b.id
        WHERE uf.userId = ? AND p.status = 'active'
        ORDER BY uf.createdAt DESC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [userId, limit, offset]);

      return {
        data: results,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error obteniendo favoritos:', error.message);
      throw error;
    }
  }

  /**
   * Obtener historial de cupones del usuario
   */
  async getCouponHistory(userId, options = {}) {
    try {
      const { page = 1, limit = 20, status = null } = options;
      const offset = (page - 1) * limit;

      let where = 'c.userId = ?';
      let params = [userId];

      if (status) {
        where += ' AND c.status = ?';
        params.push(status);
      }

      // Contar total
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM coupons c 
        WHERE ${where}
      `;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos
      const dataQuery = `
        SELECT 
          c.*,
          p.title as promotionTitle,
          p.discountType,
          p.discountValue,
          b.name as businessName,
          b.logo as businessLogo
        FROM coupons c 
        JOIN promotions p ON c.promotionId = p.id 
        JOIN businesses b ON c.businessId = b.id
        WHERE ${where}
        ORDER BY c.generatedAt DESC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [...params, limit, offset]);

      return {
        data: results,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error obteniendo historial de cupones:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar avatar del usuario
   */
  async updateAvatar(userId, avatarUrl) {
    try {
      await this.update(userId, { 
        avatar: avatarUrl,
        updatedAt: new Date()
      });
      
      logger.info(`Avatar actualizado para usuario ID: ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando avatar:', error.message);
      throw error;
    }
  }

  /**
   * Override del método findById para excluir password
   */
  async findById(id) {
    try {
      const user = await super.findById(id);
      if (user && user.password) {
        delete user.password;
      }
      return user;
    } catch (error) {
      logger.error('Error en findById:', error.message);
      throw error;
    }
  }

  /**
   * Override del método update para manejar timestamps
   */
  async update(id, data) {
    try {
      data.updatedAt = new Date();
      
      // Hash password si se está actualizando
      if (data.password) {
        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
        data.password = await bcrypt.hash(data.password, saltRounds);
      }

      const user = await super.update(id, data);
      
      // Eliminar password del objeto retornado
      if (user && user.password) {
        delete user.password;
      }
      
      return user;
    } catch (error) {
      logger.error('Error en update:', error.message);
      throw error;
    }
  }
}

export default new User();