import BaseModel from './BaseModel.js';
import logger from '../utils/logger.js';

/**
 * Modelo Business - Gestión de negocios en el sistema
 */
class Business extends BaseModel {
  constructor() {
    super('businesses', 'id');
  }

  /**
   * Crear nuevo negocio
   */
  async create(businessData) {
    try {
      // Agregar timestamps y valores por defecto
      businessData.createdAt = new Date();
      businessData.updatedAt = new Date();
      businessData.isVerified = false;
      businessData.isActive = true;
      businessData.rating = 0;
      businessData.totalPromotions = 0;

      const business = await super.create(businessData);
      
      logger.info(`Negocio creado: ${business.name} (ID: ${business.id})`);
      return business;
    } catch (error) {
      logger.error('Error creando negocio:', error.message);
      throw error;
    }
  }

  /**
   * Encontrar negocio por usuario
   */
  async findByUserId(userId) {
    try {
      return await this.findOne('userId = ? AND deletedAt IS NULL', [userId]);
    } catch (error) {
      logger.error('Error buscando negocio por usuario:', error.message);
      throw error;
    }
  }

  /**
   * Buscar negocios por ubicación (dentro de un radio)
   */
  async findNearby(latitude, longitude, radius = 10000, options = {}) {
    try {
      const { page = 1, limit = 20, category = null } = options;
      const offset = (page - 1) * limit;

      let whereClause = `
        isActive = 1 AND isVerified = 1 AND deletedAt IS NULL
        AND (6371000 * acos(cos(radians(?)) * cos(radians(latitude)) 
        * cos(radians(longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(latitude)))) <= ?
      `;
      let params = [latitude, longitude, latitude, radius];

      if (category) {
        whereClause += ' AND category = ?';
        params.push(category);
      }

      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM ${this.tableName} WHERE ${whereClause}`;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos con distancia
      const dataQuery = `
        SELECT *,
        (6371000 * acos(cos(radians(?)) * cos(radians(latitude)) 
        * cos(radians(longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(latitude)))) AS distance
        FROM ${this.tableName}
        WHERE ${whereClause}
        ORDER BY distance ASC
        LIMIT ? OFFSET ?
      `;
      const results = await this.executeCustomQuery(dataQuery, [
        latitude, longitude, latitude, ...params, limit, offset
      ]);

      // Parsear campos JSON
      const processedResults = results.map(business => this.processBusinessData(business));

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
      logger.error('Error buscando negocios cercanos:', error.message);
      throw error;
    }
  }

  /**
   * Buscar negocios por categoría
   */
  async findByCategory(category, options = {}) {
    try {
      const where = 'category = ? AND isActive = 1 AND isVerified = 1 AND deletedAt IS NULL';
      const result = await this.findAll({
        ...options,
        where,
        whereParams: [category]
      });

      // Procesar datos de cada negocio
      result.data = result.data.map(business => this.processBusinessData(business));

      return result;
    } catch (error) {
      logger.error('Error buscando negocios por categoría:', error.message);
      throw error;
    }
  }

  /**
   * Buscar negocios por texto (nombre, descripción)
   */
  async search(searchTerm, options = {}) {
    try {
      const { page = 1, limit = 20, latitude = null, longitude = null, radius = null } = options;
      const offset = (page - 1) * limit;

      let whereClause = `
        (name LIKE ? OR description LIKE ?) 
        AND isActive = 1 AND isVerified = 1 AND deletedAt IS NULL
      `;
      let params = [`%${searchTerm}%`, `%${searchTerm}%`];

      // Si se proporciona ubicación, agregar filtro de distancia
      if (latitude && longitude && radius) {
        whereClause += ` AND (6371000 * acos(cos(radians(?)) * cos(radians(latitude)) 
        * cos(radians(longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(latitude)))) <= ?`;
        params.push(latitude, longitude, latitude, radius);
      }

      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM ${this.tableName} WHERE ${whereClause}`;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Construir query de datos
      let dataQuery = `SELECT *`;
      
      if (latitude && longitude) {
        dataQuery += `, (6371000 * acos(cos(radians(?)) * cos(radians(latitude)) 
        * cos(radians(longitude) - radians(?)) + sin(radians(?)) 
        * sin(radians(latitude)))) AS distance`;
        params = [latitude, longitude, latitude, ...params];
      }
      
      dataQuery += ` FROM ${this.tableName} WHERE ${whereClause}`;
      
      if (latitude && longitude) {
        dataQuery += ' ORDER BY distance ASC';
      } else {
        dataQuery += ' ORDER BY rating DESC, name ASC';
      }
      
      dataQuery += ' LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const results = await this.executeCustomQuery(dataQuery, params);

      // Procesar datos
      const processedResults = results.map(business => this.processBusinessData(business));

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
      logger.error('Error en búsqueda de negocios:', error.message);
      throw error;
    }
  }

  /**
   * Obtener detalles completos del negocio
   */
  async getDetails(businessId) {
    try {
      const business = await this.findById(businessId);
      
      if (!business) {
        return null;
      }

      // Procesar datos del negocio
      const processedBusiness = this.processBusinessData(business);

      // Obtener estadísticas adicionales
      const stats = await this.getBusinessStats(businessId);
      processedBusiness.stats = stats;

      // Obtener promociones activas
      const activePromotions = await this.executeCustomQuery(`
        SELECT COUNT(*) as total 
        FROM promotions 
        WHERE businessId = ? AND status = 'active' AND validUntil > NOW()
      `, [businessId]);
      
      processedBusiness.activePromotions = activePromotions[0].total;

      return processedBusiness;
    } catch (error) {
      logger.error('Error obteniendo detalles del negocio:', error.message);
      throw error;
    }
  }

  /**
   * Obtener estadísticas del negocio
   */
  async getBusinessStats(businessId) {
    try {
      const queries = await Promise.all([
        // Total de promociones
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM promotions WHERE businessId = ?',
          [businessId]
        ),
        // Promociones activas
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM promotions WHERE businessId = ? AND status = "active"',
          [businessId]
        ),
        // Total de cupones generados
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE businessId = ?',
          [businessId]
        ),
        // Cupones redimidos
        this.executeCustomQuery(
          'SELECT COUNT(*) as total FROM coupons WHERE businessId = ? AND status = "used"',
          [businessId]
        ),
        // Calificación promedio (si existe tabla de reviews)
        this.executeCustomQuery(`
          SELECT COALESCE(AVG(rating), 0) as avgRating, COUNT(*) as totalReviews 
          FROM business_reviews 
          WHERE businessId = ?
        `, [businessId])
      ]);

      const totalRedemptions = queries[3][0].total;
      const totalCoupons = queries[2][0].total;
      const redemptionRate = totalCoupons > 0 ? (totalRedemptions / totalCoupons) * 100 : 0;

      return {
        totalPromotions: queries[0][0].total,
        activePromotions: queries[1][0].total,
        totalCoupons: totalCoupons,
        redeemedCoupons: totalRedemptions,
        redemptionRate: Math.round(redemptionRate * 100) / 100,
        avgRating: Math.round(queries[4][0].avgRating * 10) / 10,
        totalReviews: queries[4][0].totalReviews
      };
    } catch (error) {
      logger.error('Error obteniendo estadísticas del negocio:', error.message);
      return {
        totalPromotions: 0,
        activePromotions: 0,
        totalCoupons: 0,
        redeemedCoupons: 0,
        redemptionRate: 0,
        avgRating: 0,
        totalReviews: 0
      };
    }
  }

  /**
   * Verificar negocio (solo admin)
   */
  async verify(businessId, adminId) {
    try {
      const result = await this.update(businessId, {
        isVerified: true,
        verifiedAt: new Date(),
        verifiedBy: adminId,
        updatedAt: new Date()
      });

      logger.info(`Negocio verificado ID: ${businessId} por admin ID: ${adminId}`);
      return result;
    } catch (error) {
      logger.error('Error verificando negocio:', error.message);
      throw error;
    }
  }

  /**
   * Desactivar negocio
   */
  async deactivate(businessId, reason = null) {
    try {
      const updateData = {
        isActive: false,
        deactivatedAt: new Date(),
        updatedAt: new Date()
      };

      if (reason) {
        updateData.deactivationReason = reason;
      }

      await this.update(businessId, updateData);
      
      // También desactivar todas las promociones del negocio
      await this.executeCustomQuery(
        'UPDATE promotions SET status = "paused" WHERE businessId = ? AND status = "active"',
        [businessId]
      );

      logger.info(`Negocio desactivado ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error desactivando negocio:', error.message);
      throw error;
    }
  }

  /**
   * Reactivar negocio
   */
  async reactivate(businessId) {
    try {
      await this.update(businessId, {
        isActive: true,
        deactivatedAt: null,
        deactivationReason: null,
        updatedAt: new Date()
      });

      logger.info(`Negocio reactivado ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error reactivando negocio:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar ubicación del negocio
   */
  async updateLocation(businessId, locationData) {
    try {
      const updateData = {
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        address: locationData.address,
        city: locationData.city,
        state: locationData.state,
        zipCode: locationData.zipCode,
        updatedAt: new Date()
      };

      await this.update(businessId, updateData);
      logger.info(`Ubicación actualizada para negocio ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando ubicación del negocio:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar información de contacto
   */
  async updateContact(businessId, contactData) {
    try {
      const updateData = {
        phone: contactData.phone,
        email: contactData.email,
        website: contactData.website,
        socialMedia: JSON.stringify(contactData.socialMedia || {}),
        updatedAt: new Date()
      };

      await this.update(businessId, updateData);
      logger.info(`Contacto actualizado para negocio ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando contacto del negocio:', error.message);
      throw error;
    }
  }

  /**
   * Actualizar horarios del negocio
   */
  async updateHours(businessId, hours) {
    try {
      await this.update(businessId, {
        hours: JSON.stringify(hours),
        updatedAt: new Date()
      });

      logger.info(`Horarios actualizados para negocio ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error actualizando horarios:', error.message);
      throw error;
    }
  }

  /**
   * Agregar imagen a galería del negocio
   */
  async addImage(businessId, imageUrl) {
    try {
      const business = await this.findById(businessId);
      
      if (!business) {
        throw new Error('Negocio no encontrado');
      }

      let images = [];
      if (business.images && typeof business.images === 'string') {
        images = JSON.parse(business.images);
      }

      images.push(imageUrl);

      await this.update(businessId, {
        images: JSON.stringify(images),
        updatedAt: new Date()
      });

      logger.info(`Imagen agregada al negocio ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error agregando imagen:', error.message);
      throw error;
    }
  }

  /**
   * Eliminar imagen de galería
   */
  async removeImage(businessId, imageUrl) {
    try {
      const business = await this.findById(businessId);
      
      if (!business) {
        throw new Error('Negocio no encontrado');
      }

      let images = [];
      if (business.images && typeof business.images === 'string') {
        images = JSON.parse(business.images);
      }

      images = images.filter(img => img !== imageUrl);

      await this.update(businessId, {
        images: JSON.stringify(images),
        updatedAt: new Date()
      });

      logger.info(`Imagen eliminada del negocio ID: ${businessId}`);
      return true;
    } catch (error) {
      logger.error('Error eliminando imagen:', error.message);
      throw error;
    }
  }

  /**
   * Obtener promociones del negocio
   */
  async getPromotions(businessId, options = {}) {
    try {
      const { page = 1, limit = 20, status = null } = options;
      const offset = (page - 1) * limit;

      let whereClause = 'businessId = ?';
      let params = [businessId];

      if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
      }

      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM promotions WHERE ${whereClause}`;
      const countResult = await this.executeCustomQuery(countQuery, params);
      const total = countResult[0].total;

      // Obtener datos
      const dataQuery = `
        SELECT * FROM promotions 
        WHERE ${whereClause}
        ORDER BY createdAt DESC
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
      logger.error('Error obteniendo promociones del negocio:', error.message);
      throw error;
    }
  }

  /**
   * Procesar datos del negocio (parsear JSON, etc.)
   */
  processBusinessData(business) {
    try {
      // Parsear campos JSON
      if (business.hours && typeof business.hours === 'string') {
        business.hours = JSON.parse(business.hours);
      }
      
      if (business.socialMedia && typeof business.socialMedia === 'string') {
        business.socialMedia = JSON.parse(business.socialMedia);
      }
      
      if (business.images && typeof business.images === 'string') {
        business.images = JSON.parse(business.images);
      }

      // Formatear distancia si existe
      if (business.distance !== undefined) {
        business.distance = Math.round(business.distance);
      }

      return business;
    } catch (error) {
      logger.error('Error procesando datos del negocio:', error.message);
      return business;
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

export default new Business();