import BaseModel from './BaseModel.js';
import logger from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Modelo Coupon - Gestión de cupones generados
 */
class Coupon extends BaseModel {
  constructor() {
    super('coupons', 'id');
  }

  /**
   * Generar nuevo cupón
   */
  async generate(couponData) {
    try {
      // Generar código único
      const code = this.generateUniqueCode();
      
      // Agregar datos del cupón
      couponData.code = code;
      couponData.status = 'active';
      couponData.generatedAt = new Date();
      
      // Calcular fecha de expiración basada en la promoción
      if (couponData.promotionValidUntil) {
        couponData.expiresAt = new Date(couponData.promotionValidUntil);
        delete couponData.promotionValidUntil;
      }

      const coupon = await super.create(couponData);
      
      logger.info(`Cupón generado: ${code} para usuario ${couponData.userId}`);
      return coupon;
    } catch (error) {
      logger.error('Error generando cupón:', error.message);
      throw error;
    }
  }

  /**
   * Generar código único para cupón
   */
  generateUniqueCode() {
    const length = parseInt(process.env.COUPON_CODE_LENGTH) || 8;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    
    for (let i = 0; i < length; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    // Agregar timestamp para mayor unicidad
    const timestamp = Date.now().toString().slice(-4);
    return code + timestamp;
  }

  /**
   * Encontrar cupón por código
   */
  async findByCode(code) {
    try {
      return await this.findOne('code = ? AND deletedAt IS NULL', [code]);
    } catch (error) {
      logger.error('Error buscando cupón por código:', error.message);
      throw error;
    }
  }

  /**
   * Obtener detalles completos del cupón con información relacionada
   */
  async getDetails(couponId) {
    try {
      const query = `
        SELECT 
          c.*,
          p.title as promotionTitle,
          p.description as promotionDescription,
          p.discountType,
          p.discountValue,
          p.originalPrice,
          p.finalPrice,
          p.image as promotionImage,
          p.termsAndConditions,
          b.name as businessName,
          b.logo as businessLogo,
          b.address as businessAddress,
          b.phone as businessPhone,
          b.latitude as businessLatitude,
          b.longitude as businessLongitude,
          u.name as userName,
          u.email as userEmail
        FROM coupons c
        JOIN promotions p ON c.promotionId = p.id
        JOIN businesses b ON c.businessId = b.id
        JOIN users u ON c.userId = u.id
        WHERE c.id = ? AND c.deletedAt IS NULL
      `;

      const results = await this.executeCustomQuery(query, [couponId]);
      
      if (results.length === 0) {
        return null;
      }

      return this.processCouponData(results[0]);
    } catch (error) {
      logger.error('Error obteniendo detalles del cupón:', error.message);
      throw error;
    }
  }

  /**
   * Obtener detalles del cupón por código
   */
  async getDetailsByCode(code) {
    try {
      const query = `
        SELECT 
          c.*,
          p.title as promotionTitle,
          p.description as promotionDescription,
          p.discountType,
          p.discountValue,
          p.originalPrice,
          p.finalPrice,
          p.image as promotionImage,
          p.termsAndConditions,
          b.name as businessName,
          b.logo as businessLogo,
          b.address as businessAddress,
          b.phone as businessPhone,
          b.latitude as businessLatitude,
          b.longitude as businessLongitude,
          u.name as userName,
          u.email as userEmail
        FROM coupons c
        JOIN promotions p ON c.promotionId = p.id
        JOIN businesses b ON c.businessId = b.id
        JOIN users u ON c.userId = u.id
        WHERE c.code = ? AND c.deletedAt IS NULL
      `;

      const results = await this.executeCustomQuery(query, [code]);
      
      if (results.length === 0) {
        return null;
      }

      return this.processCouponData(results[0]);
    } catch (error) {
      logger.error('Error obteniendo detalles del cupón por código:', error.message);
      throw error;
    }
  }

  /**
   * Validar cupón antes de redimir
   */
  async validate(code) {
    try {
      const coupon = await this.getDetailsByCode(code);
      
      if (!coupon) {
        return { valid: false, reason: 'Cupón no encontrado', code: 'COUPON_NOT_FOUND' };
      }

      // Verificar estado del cupón
      if (coupon.status !== 'active') {
        return { 
          valid: false, 
          reason: `Cupón ${coupon.status === 'used' ? 'ya utilizado' : 'no válido'}`,
          code: coupon.status === 'used' ? 'ALREADY_USED' : 'INVALID_STATUS'
        };
      }

      // Verificar expiración
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        return { valid: false, reason: 'Cupón expirado', code: 'EXPIRED' };
      }

      // Verificar que la promoción esté activa
      const promotion = await this.executeCustomQuery(
        'SELECT status, isApproved, validUntil FROM promotions WHERE id = ?',
        [coupon.promotionId]
      );

      if (promotion.length === 0 || promotion[0].status !== 'active' || !promotion[0].isApproved) {
        return { valid: false, reason: 'Promoción no disponible', code: 'PROMOTION_INACTIVE' };
      }

      if (promotion[0].validUntil && new Date(promotion[0].validUntil) < new Date()) {
        return { valid: false, reason: 'Promoción expirada', code: 'PROMOTION_EXPIRED' };
      }

      // Verificar que el negocio esté activo
      const business = await this.executeCustomQuery(
        'SELECT isActive, isVerified FROM businesses WHERE id = ?',
        [coupon.businessId]
      );

      if (business.length === 0 || !business[0].isActive || !business[0].isVerified) {
        return { valid: false, reason: 'Negocio no disponible', code: 'BUSINESS_INACTIVE' };
      }

      return { valid: true, coupon };
    } catch (error) {
      logger.error('Error validando cupón:', error.message);
      return { valid: false, reason: 'Error interno', code: 'INTERNAL_ERROR' };
    }
  }

  /**
   * Redimir cupón
   */
  async redeem(code, redemptionData = {}) {
    try {
      // Validar cupón
      const validation = await this.validate(code);
      
      if (!validation.valid) {
        return { success: false, ...validation };
      }

      const coupon = validation.coupon;

      // Marcar como usado
      const updateData = {
        status: 'used',
        usedAt: new Date(),
        redeemedBy: redemptionData.redeemedBy || null,
        redemptionNotes: redemptionData.notes || null,
        updatedAt: new Date()
      };

      await this.update(coupon.id, updateData);

      // Incrementar contador de uso en la promoción
      await this.executeCustomQuery(
        'UPDATE promotions SET usedCount = usedCount + 1, updatedAt = ? WHERE id = ?',
        [new Date(), coupon.promotionId]
      );

      logger.info(`Cupón redimido: ${code} por usuario ${coupon.userId}`);

      // Retornar cupón actualizado
      const updatedCoupon = await this.getDetails(coupon.id);
      
      return { 
        success: true, 
        message: 'Cupón redimido exitosamente',
        coupon: updatedCoupon
      };
    } catch (error) {
      logger.error('Error redimiendo cupón:', error.message);
      return { success: false, reason: 'Error interno', code: 'INTERNAL_ERROR' };
    }
  }

  /**
   * Cancelar cupón
   */
  async cancel(couponId, reason = null) {
    try {
      const updateData = {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancellationReason: reason,
        updatedAt: new Date()
      };

      await this.update(couponId, updateData);

      logger.info(`Cupón cancelado ID: ${couponId}`);
      return true;
    } catch (error) {
      logger.error('Error cancelando cupón:', error.message);
      throw error;
    }
  }

  /**
   * Obtener cupones por usuario
   */
  async findByUserId(userId, options = {}) {
    try {
      const { status = null, page = 1, limit = 20 } = options;
      const offset = (page - 1) * limit;

      let whereClause = 'c.userId = ? AND c.deletedAt IS NULL';
      let params = [userId];

      if (status) {
        whereClause += ' AND c.status = ?';
        params.push(status);
      }

      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM coupons c WHERE ${whereClause}`;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos
      const dataQuery = `
        SELECT 
          c.*,
          p.title as promotionTitle,
          p.discountType,
          p.discountValue,
          p.image as promotionImage,
          b.name as businessName,
          b.logo as businessLogo,
          b.address as businessAddress
        FROM coupons c
        JOIN promotions p ON c.promotionId = p.id
        JOIN businesses b ON c.businessId = b.id
        WHERE ${whereClause}
        ORDER BY c.generatedAt DESC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [...params, limit, offset]);

      return {
        data: results.map(coupon => this.processCouponData(coupon)),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error obteniendo cupones por usuario:', error.message);
      throw error;
    }
  }

  /**
   * Obtener cupones por negocio
   */
  async findByBusinessId(businessId, options = {}) {
    try {
      const { status = null, page = 1, limit = 20 } = options;
      const offset = (page - 1) * limit;

      let whereClause = 'c.businessId = ? AND c.deletedAt IS NULL';
      let params = [businessId];

      if (status) {
        whereClause += ' AND c.status = ?';
        params.push(status);
      }

      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM coupons c WHERE ${whereClause}`;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos
      const dataQuery = `
        SELECT 
          c.*,
          p.title as promotionTitle,
          p.discountType,
          p.discountValue,
          u.name as userName,
          u.email as userEmail
        FROM coupons c
        JOIN promotions p ON c.promotionId = p.id
        JOIN users u ON c.userId = u.id
        WHERE ${whereClause}
        ORDER BY c.generatedAt DESC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [...params, limit, offset]);

      return {
        data: results.map(coupon => this.processCouponData(coupon)),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error obteniendo cupones por negocio:', error.message);
      throw error;
    }
  }

  /**
   * Obtener cupones por promoción
   */
  async findByPromotionId(promotionId, options = {}) {
    try {
      const { status = null } = options;
      
      let where = 'promotionId = ? AND deletedAt IS NULL';
      let params = [promotionId];

      if (status) {
        where += ' AND status = ?';
        params.push(status);
      }

      return await this.findAll({
        ...options,
        where,
        whereParams: params,
        orderBy: 'generatedAt',
        orderDirection: 'DESC'
      });
    } catch (error) {
      logger.error('Error obteniendo cupones por promoción:', error.message);
      throw error;
    }
  }

  /**
   * Verificar si el usuario ya generó un cupón para una promoción
   */
  async hasUserCoupon(userId, promotionId) {
    try {
      const coupon = await this.findOne(
        'userId = ? AND promotionId = ? AND status IN ("active", "used") AND deletedAt IS NULL',
        [userId, promotionId]
      );
      
      return coupon !== null;
    } catch (error) {
      logger.error('Error verificando cupón de usuario:', error.message);
      throw error;
    }
  }

  /**
   * Obtener estadísticas de cupones
   */
  async getStats(filters = {}) {
    try {
      const { businessId = null, promotionId = null, dateFrom = null, dateTo = null } = filters;
      
      let whereClause = 'deletedAt IS NULL';
      let params = [];

      if (businessId) {
        whereClause += ' AND businessId = ?';
        params.push(businessId);
      }

      if (promotionId) {
        whereClause += ' AND promotionId = ?';
        params.push(promotionId);
      }

      if (dateFrom) {
        whereClause += ' AND generatedAt >= ?';
        params.push(dateFrom);
      }

      if (dateTo) {
        whereClause += ' AND generatedAt <= ?';
        params.push(dateTo);
      }

      const queries = await Promise.all([
        // Total de cupones
        this.executeCustomQuery(
          `SELECT COUNT(*) as total FROM coupons WHERE ${whereClause}`,
          params
        ),
        // Cupones por estado
        this.executeCustomQuery(
          `SELECT status, COUNT(*) as count FROM coupons WHERE ${whereClause} GROUP BY status`,
          params
        ),
        // Cupones por día (últimos 30 días)
        this.executeCustomQuery(`
          SELECT 
            DATE(generatedAt) as date, 
            COUNT(*) as count 
          FROM coupons 
          WHERE ${whereClause} AND generatedAt >= DATE_SUB(NOW(), INTERVAL 30 DAY)
          GROUP BY DATE(generatedAt) 
          ORDER BY date DESC
        `, params)
      ]);

      const statusCounts = {};
      queries[1].forEach(row => {
        statusCounts[row.status] = row.count;
      });

      return {
        total: queries[0][0].total,
        byStatus: statusCounts,
        dailyStats: queries[2]
      };
    } catch (error) {
      logger.error('Error obteniendo estadísticas de cupones:', error.message);
      throw error;
    }
  }

  /**
   * Obtener cupones que expiran pronto
   */
  async getExpiringSoon(days = 3, options = {}) {
    try {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + days);

      const where = `
        status = 'active' AND deletedAt IS NULL
        AND expiresAt <= ? AND expiresAt > NOW()
      `;

      return await this.findAll({
        ...options,
        where,
        whereParams: [futureDate],
        orderBy: 'expiresAt',
        orderDirection: 'ASC'
      });
    } catch (error) {
      logger.error('Error obteniendo cupones que expiran pronto:', error.message);
      throw error;
    }
  }

  /**
   * Marcar cupones expirados
   */
  async markExpired() {
    try {
      const result = await this.executeCustomQuery(
        'UPDATE coupons SET status = "expired", updatedAt = ? WHERE status = "active" AND expiresAt < NOW()',
        [new Date()]
      );

      logger.info(`${result.affectedRows} cupones marcados como expirados`);
      return result.affectedRows;
    } catch (error) {
      logger.error('Error marcando cupones expirados:', error.message);
      throw error;
    }
  }

  /**
   * Procesar datos del cupón
   */
  processCouponData(coupon) {
    try {
      // Calcular días restantes si tiene fecha de expiración
      if (coupon.expiresAt) {
        const now = new Date();
        const diffTime = new Date(coupon.expiresAt) - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        coupon.daysRemaining = Math.max(0, diffDays);
        coupon.isExpiringSoon = diffDays <= 3 && diffDays > 0;
      }

      // Formatear fechas
      if (coupon.generatedAt) {
        coupon.generatedAt = new Date(coupon.generatedAt);
      }
      
      if (coupon.usedAt) {
        coupon.usedAt = new Date(coupon.usedAt);
      }
      
      if (coupon.expiresAt) {
        coupon.expiresAt = new Date(coupon.expiresAt);
      }

      return coupon;
    } catch (error) {
      logger.error('Error procesando datos del cupón:', error.message);
      return coupon;
    }
  }

  /**
   * Override del método update para manejar timestamps
   */
  async update(id, data) {
    try {
      data.updatedAt = new Date();
      return await super.update(id, data);
    } catch (error) {
      logger.error('Error en update:', error.message);
      throw error;
    }
  }
}

export default new Coupon();