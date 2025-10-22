import BaseModel from './BaseModel.js';
import logger from '../utils/logger.js';

/**
 * Modelo Promotion - Gestión de promociones y ofertas
 */
class Promotion extends BaseModel {
  constructor() {
    super('promotions', 'id');
  }

  /**
   * Crear nueva promoción
   */
  async create(promotionData) {
    try {
      // Agregar timestamps y valores por defecto
      promotionData.createdAt = new Date();
      promotionData.updatedAt = new Date();
      promotionData.status = 'draft';
      promotionData.isApproved = false;
      promotionData.isFeatured = false;
      promotionData.usedCount = 0;

      // Validar y procesar fechas
      if (promotionData.validFrom) {
        promotionData.validFrom = new Date(promotionData.validFrom);
      }
      
      if (promotionData.validUntil) {
        promotionData.validUntil = new Date(promotionData.validUntil);
      }

      const promotion = await super.create(promotionData);
      
      logger.info(`Promoción creada: ${promotion.title} (ID: ${promotion.id})`);
      return promotion;
    } catch (error) {
      logger.error('Error creando promoción:', error.message);
      throw error;
    }
  }

  /**
   * Buscar promociones por negocio
   */
  async findByBusinessId(businessId, options = {}) {
    try {
      const { status = null } = options;
      
      let where = 'businessId = ? AND deletedAt IS NULL';
      let params = [businessId];

      if (status) {
        where += ' AND status = ?';
        params.push(status);
      }

      return await this.findAll({
        ...options,
        where,
        whereParams: params,
        orderBy: 'createdAt',
        orderDirection: 'DESC'
      });
    } catch (error) {
      logger.error('Error buscando promociones por negocio:', error.message);
      throw error;
    }
  }

  /**
   * Buscar promociones cercanas por ubicación
   */
  async findNearby(latitude, longitude, radius = 10000, options = {}) {
    try {
      const { page = 1, limit = 20, category = null, minDiscount = null } = options;
      const offset = (page - 1) * limit;

      let whereClause = `
        p.status = 'active' AND p.isApproved = 1 AND p.deletedAt IS NULL
        AND p.validUntil > NOW() AND b.isActive = 1 AND b.isVerified = 1
        AND (6371000 * acos(cos(radians(?)) * cos(radians(b.latitude)) 
        * cos(radians(b.longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(b.latitude)))) <= ?
      `;
      let params = [latitude, longitude, latitude, radius];

      if (category) {
        whereClause += ' AND p.category = ?';
        params.push(category);
      }

      if (minDiscount) {
        whereClause += ' AND p.discountValue >= ?';
        params.push(minDiscount);
      }

      // Contar total
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM promotions p 
        JOIN businesses b ON p.businessId = b.id 
        WHERE ${whereClause}
      `;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos con información del negocio y distancia
      const dataQuery = `
        SELECT 
          p.*,
          b.name as businessName,
          b.logo as businessLogo,
          b.address as businessAddress,
          b.phone as businessPhone,
          b.rating as businessRating,
          (6371000 * acos(cos(radians(?)) * cos(radians(b.latitude)) 
          * cos(radians(b.longitude) - radians(?)) + sin(radians(?)) 
          * sin(radians(b.latitude)))) AS distance
        FROM promotions p 
        JOIN businesses b ON p.businessId = b.id
        WHERE ${whereClause}
        ORDER BY distance ASC, p.isFeatured DESC, p.createdAt DESC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [
        latitude, longitude, latitude, ...params, limit, offset
      ]);

      // Procesar resultados
      const processedResults = results.map(promotion => this.processPromotionData(promotion));

      return {
        data: processedResults,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error buscando promociones cercanas:', error.message);
      throw error;
    }
  }

  /**
   * Buscar promociones por categoría
   */
  async findByCategory(category, options = {}) {
    try {
      const where = `
        category = ? AND status = 'active' AND isApproved = 1 
        AND deletedAt IS NULL AND validUntil > NOW()
      `;
      
      const result = await this.findAll({
        ...options,
        where,
        whereParams: [category],
        orderBy: 'isFeatured DESC, createdAt',
        orderDirection: 'DESC'
      });

      // Agregar información del negocio
      for (let promotion of result.data) {
        const business = await this.executeCustomQuery(
          'SELECT name, logo, address, rating FROM businesses WHERE id = ?',
          [promotion.businessId]
        );
        
        if (business.length > 0) {
          promotion.business = business[0];
        }
      }

      return result;
    } catch (error) {
      logger.error('Error buscando promociones por categoría:', error.message);
      throw error;
    }
  }

  /**
   * Buscar promociones destacadas
   */
  async findFeatured(options = {}) {
    try {
      const where = `
        isFeatured = 1 AND status = 'active' AND isApproved = 1 
        AND deletedAt IS NULL AND validUntil > NOW()
      `;
      
      const result = await this.findAll({
        ...options,
        where,
        whereParams: [],
        orderBy: 'createdAt',
        orderDirection: 'DESC'
      });

      // Agregar información del negocio
      for (let promotion of result.data) {
        const business = await this.executeCustomQuery(
          'SELECT name, logo, address, rating FROM businesses WHERE id = ?',
          [promotion.businessId]
        );
        
        if (business.length > 0) {
          promotion.business = business[0];
        }
      }

      return result;
    } catch (error) {
      logger.error('Error buscando promociones destacadas:', error.message);
      throw error;
    }
  }

  /**
   * Buscar promociones por texto
   */
  async search(searchTerm, options = {}) {
    try {
      const { 
        page = 1, 
        limit = 20, 
        latitude = null, 
        longitude = null, 
        radius = null 
      } = options;
      const offset = (page - 1) * limit;

      let whereClause = `
        (p.title LIKE ? OR p.description LIKE ?) 
        AND p.status = 'active' AND p.isApproved = 1 AND p.deletedAt IS NULL 
        AND p.validUntil > NOW() AND b.isActive = 1 AND b.isVerified = 1
      `;
      let params = [`%${searchTerm}%`, `%${searchTerm}%`];

      // Si se proporciona ubicación, agregar filtro de distancia
      if (latitude && longitude && radius) {
        whereClause += ` AND (6371000 * acos(cos(radians(?)) * cos(radians(b.latitude)) 
        * cos(radians(b.longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(b.latitude)))) <= ?`;
        params.push(latitude, longitude, latitude, radius);
      }

      // Contar total
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM promotions p 
        JOIN businesses b ON p.businessId = b.id 
        WHERE ${whereClause}
      `;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Construir query de datos
      let dataQuery = `
        SELECT 
          p.*,
          b.name as businessName,
          b.logo as businessLogo,
          b.address as businessAddress,
          b.rating as businessRating
      `;
      
      if (latitude && longitude) {
        dataQuery += `, (6371000 * acos(cos(radians(?)) * cos(radians(b.latitude)) 
        * cos(radians(b.longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(b.latitude)))) AS distance`;
        params = [latitude, longitude, latitude, ...params];
      }
      
      dataQuery += ` FROM promotions p JOIN businesses b ON p.businessId = b.id WHERE ${whereClause}`;
      
      if (latitude && longitude) {
        dataQuery += ' ORDER BY distance ASC, p.isFeatured DESC';
      } else {
        dataQuery += ' ORDER BY p.isFeatured DESC, p.createdAt DESC';
      }
      
      dataQuery += ' LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const results = await this.executeCustomQuery(dataQuery, params);

      // Procesar resultados
      const processedResults = results.map(promotion => this.processPromotionData(promotion));

      return {
        data: processedResults,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error en búsqueda de promociones:', error.message);
      throw error;
    }
  }

  /**
   * Obtener detalles completos de la promoción
   */
  async getDetails(promotionId) {
    try {
      const promotion = await this.findById(promotionId);
      
      if (!promotion) {
        return null;
      }

      // Obtener información del negocio
      const business = await this.executeCustomQuery(`
        SELECT 
          id, name, logo, address, phone, email, website, 
          latitude, longitude, rating, hours, socialMedia
        FROM businesses 
        WHERE id = ?
      `, [promotion.businessId]);

      if (business.length > 0) {
        promotion.business = business[0];
        
        // Parsear campos JSON del negocio
        if (promotion.business.hours && typeof promotion.business.hours === 'string') {
          promotion.business.hours = JSON.parse(promotion.business.hours);
        }
        
        if (promotion.business.socialMedia && typeof promotion.business.socialMedia === 'string') {
          promotion.business.socialMedia = JSON.parse(promotion.business.socialMedia);
        }
      }

      // Obtener estadísticas de la promoción
      const stats = await this.getPromotionStats(promotionId);
      promotion.stats = stats;

      // Verificar si está en favoritos del usuario (si se proporciona userId)
      // Esta información se puede agregar en el controlador

      return this.processPromotionData(promotion);
    } catch (error) {
      logger.error('Error obteniendo detalles de promoción:', error.message);
      throw error;
    }
  }

  /**
   * Obtener estadísticas de la promoción
   */
  async getPromotionStats(promotionId) {
    try {
      const queries = await Promise.all([
        // Total de cupones generados
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE promotionId = ?',
          [promotionId]
        ),
        // Cupones redimidos
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE promotionId = ? AND status = "used"',
          [promotionId]
        ),
        // Usuarios únicos que generaron cupones
        this.executeCustomQuery(
          'SELECT COUNT(DISTINCT userId) as total FROM coupons WHERE promotionId = ?',
          [promotionId]
        ),
        // Fecha del primer cupón generado
        this.executeCustomQuery(
          'SELECT MIN(generatedAt) as firstCoupon FROM coupons WHERE promotionId = ?',
          [promotionId]
        ),
        // Fecha del último cupón generado
        this.executeCustomQuery(
          'SELECT MAX(generatedAt) as lastCoupon FROM coupons WHERE promotionId = ?',
          [promotionId]
        )
      ]);

      const totalCoupons = queries[0][0].total;
      const redeemedCoupons = queries[1][0].total;
      const redemptionRate = totalCoupons > 0 ? (redeemedCoupons / totalCoupons) * 100 : 0;

      return {
        totalCoupons,
        redeemedCoupons,
        redemptionRate: Math.round(redemptionRate * 100) / 100,
        uniqueUsers: queries[2][0].total,
        firstCouponDate: queries[3][0].firstCoupon,
        lastCouponDate: queries[4][0].lastCoupon
      };
    } catch (error) {
      logger.error('Error obteniendo estadísticas de promoción:', error.message);
      return {
        totalCoupons: 0,
        redeemedCoupons: 0,
        redemptionRate: 0,
        uniqueUsers: 0,
        firstCouponDate: null,
        lastCouponDate: null
      };
    }
  }

  /**
   * Aprobar promoción (solo admin)
   */
  async approve(promotionId, adminId) {
    try {
      const result = await this.update(promotionId, {
        isApproved: true,
        approvedAt: new Date(),
        approvedBy: adminId,
        status: 'active',
        updatedAt: new Date()
      });

      logger.info(`Promoción aprobada ID: ${promotionId} por admin ID: ${adminId}`);
      return result;
    } catch (error) {
      logger.error('Error aprobando promoción:', error.message);
      throw error;
    }
  }

  /**
   * Rechazar promoción (solo admin)
   */
  async reject(promotionId, adminId, reason = null) {
    try {
      const updateData = {
        isApproved: false,
        status: 'rejected',
        rejectedAt: new Date(),
        rejectedBy: adminId,
        updatedAt: new Date()
      };

      if (reason) {
        updateData.rejectionReason = reason;
      }

      const result = await this.update(promotionId, updateData);

      logger.info(`Promoción rechazada ID: ${promotionId} por admin ID: ${adminId}`);
      return result;
    } catch (error) {
      logger.error('Error rechazando promoción:', error.message);
      throw error;
    }
  }

  /**
   * Activar promoción
   */
  async activate(promotionId) {
    try {
      const result = await this.update(promotionId, {
        status: 'active',
        activatedAt: new Date(),
        updatedAt: new Date()
      });

      logger.info(`Promoción activada ID: ${promotionId}`);
      return result;
    } catch (error) {
      logger.error('Error activando promoción:', error.message);
      throw error;
    }
  }

  /**
   * Pausar promoción
   */
  async pause(promotionId) {
    try {
      const result = await this.update(promotionId, {
        status: 'paused',
        pausedAt: new Date(),
        updatedAt: new Date()
      });

      logger.info(`Promoción pausada ID: ${promotionId}`);
      return result;
    } catch (error) {
      logger.error('Error pausando promoción:', error.message);
      throw error;
    }
  }

  /**
   * Marcar como destacada
   */
  async setFeatured(promotionId, featured = true) {
    try {
      const result = await this.update(promotionId, {
        isFeatured: featured,
        featuredAt: featured ? new Date() : null,
        updatedAt: new Date()
      });

      logger.info(`Promoción ${featured ? 'marcada como destacada' : 'desmarcada'} ID: ${promotionId}`);
      return result;
    } catch (error) {
      logger.error('Error actualizando estado destacado:', error.message);
      throw error;
    }
  }

  /**
   * Incrementar contador de uso
   */
  async incrementUsage(promotionId) {
    try {
      await this.executeCustomQuery(
        'UPDATE promotions SET usedCount = usedCount + 1, updatedAt = ? WHERE id = ?',
        [new Date(), promotionId]
      );

      // Verificar si se alcanzó el límite máximo
      const promotion = await this.findById(promotionId);
      if (promotion && promotion.maxUses && promotion.usedCount >= promotion.maxUses) {
        await this.update(promotionId, {
          status: 'expired',
          expiredAt: new Date()
        });
        
        logger.info(`Promoción expirada por límite de uso ID: ${promotionId}`);
      }

      return true;
    } catch (error) {
      logger.error('Error incrementando uso de promoción:', error.message);
      throw error;
    }
  }

  /**
   * Verificar si la promoción está disponible para uso
   */
  async isAvailable(promotionId) {
    try {
      const promotion = await this.findById(promotionId);
      
      if (!promotion) {
        return { available: false, reason: 'Promoción no encontrada' };
      }

      // Verificar estado
      if (promotion.status !== 'active') {
        return { available: false, reason: 'Promoción no activa' };
      }

      // Verificar aprobación
      if (!promotion.isApproved) {
        return { available: false, reason: 'Promoción no aprobada' };
      }

      // Verificar fechas
      const now = new Date();
      if (promotion.validFrom && new Date(promotion.validFrom) > now) {
        return { available: false, reason: 'Promoción aún no válida' };
      }

      if (promotion.validUntil && new Date(promotion.validUntil) < now) {
        return { available: false, reason: 'Promoción expirada' };
      }

      // Verificar límite de uso
      if (promotion.maxUses && promotion.usedCount >= promotion.maxUses) {
        return { available: false, reason: 'Límite de uso alcanzado' };
      }

      return { available: true, promotion };
    } catch (error) {
      logger.error('Error verificando disponibilidad de promoción:', error.message);
      return { available: false, reason: 'Error interno' };
    }
  }

  /**
   * Obtener promociones que expiran pronto
   */
  async getExpiringSoon(days = 7, options = {}) {
    try {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + days);

      const where = `
        status = 'active' AND isApproved = 1 AND deletedAt IS NULL
        AND validUntil <= ? AND validUntil > NOW()
      `;

      return await this.findAll({
        ...options,
        where,
        whereParams: [futureDate],
        orderBy: 'validUntil',
        orderDirection: 'ASC'
      });
    } catch (error) {
      logger.error('Error obteniendo promociones que expiran pronto:', error.message);
      throw error;
    }
  }

  /**
   * Procesar datos de promoción
   */
  processPromotionData(promotion) {
    try {
      // Formatear fechas
      if (promotion.validFrom) {
        promotion.validFrom = new Date(promotion.validFrom);
      }
      
      if (promotion.validUntil) {
        promotion.validUntil = new Date(promotion.validUntil);
      }

      // Formatear distancia si existe
      if (promotion.distance !== undefined) {
        promotion.distance = Math.round(promotion.distance);
      }

      // Calcular días restantes
      if (promotion.validUntil) {
        const now = new Date();
        const diffTime = new Date(promotion.validUntil) - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        promotion.daysRemaining = Math.max(0, diffDays);
      }

      // Calcular porcentaje de uso
      if (promotion.maxUses && promotion.usedCount) {
        promotion.usagePercentage = Math.round((promotion.usedCount / promotion.maxUses) * 100);
      }

      return promotion;
    } catch (error) {
      logger.error('Error procesando datos de promoción:', error.message);
      return promotion;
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

export default new Promotion();